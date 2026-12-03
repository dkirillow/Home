// Seed демо-аккаунта для защиты (методичка, раздел 5 «Миграции и seed»).
// Вход: demo@home.app / demo12345.
//
// Идемпотентный: сначала удаляет демо-пользователя, его дома (каскадом — всё содержимое)
// и файлы документов, потом создаёт всё заново. Чужие аккаунты не трогает.
// Все даты — относительно «сегодня» по Москве: seed, запущенный 4 декабря,
// покажет те же «Завтра» и «через 3 дня», что и запущенный 3-го.
//
// Лежит в src, а не в prisma/: так он компилируется вместе с API в dist,
// и на проде его можно запустить в контейнере без tsx — см. «seed» в package.json.
import { hash } from 'bcrypt';
import { randomUUID } from 'node:crypto';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

import { creditSchedule, toDateKey } from '@home/shared';
import { PrismaPg } from '@prisma/adapter-pg';

import {
  AssetCategory,
  DocumentType,
  ExpenseCategory,
  PrismaClient,
  TaskCategory,
} from '../generated/prisma/client.js';

const DEMO_EMAIL = 'demo@home.app';
const DEMO_PASSWORD = 'demo12345';
const DEMO_NAME = 'Алексей';
// Второй участник — только чтобы страница «Участники» и исполнитель «Семья» выглядели живо.
// Пароля у него нет (случайный хеш), войти под ним нельзя
const PARTNER_EMAIL = 'maria.demo@home.app';
const PARTNER_NAME = 'Мария';

const DAY_MS = 24 * 60 * 60 * 1000;

// ---------- Даты ----------

const now = new Date();
const todayKey = toDateKey(now); // '2026-12-03' — сегодня по Москве
const [todayYear, todayMonth] = todayKey.split('-').map(Number) as [number, number];

// Календарный день со сдвигом от сегодня. Сохраняем так же, как API сохраняет 'YYYY-MM-DD'
// из формы: new Date('2026-12-04') = полночь UTC — по Москве это тот же день
function day(offset: number): Date {
  return new Date(toDateKey(new Date(now.getTime() + offset * DAY_MS)));
}

// Момент оплаты в месяце со сдвигом (0 — текущий, -1 — прошлый) на число dayOfMonth, 12:00 МСК
function paidIn(monthOffset: number, dayOfMonth: number): Date {
  const date = new Date(Date.UTC(todayYear, todayMonth - 1 + monthOffset, dayOfMonth, 9));
  // В текущем месяце оплата не может быть в будущем: сдвигаем на «час назад»,
  // но не раньше начала месяца (иначе в первый день месяца сумма за месяц была бы 0)
  if (monthOffset === 0 && date > now) {
    const monthStart = new Date(Date.UTC(todayYear, todayMonth - 1, 1, 0, 0));
    return new Date(Math.max(monthStart.getTime(), now.getTime() - 60 * 60 * 1000));
  }
  return date;
}

// ---------- PDF-заглушки ----------

// Минимальный настоящий PDF с несколькими строками текста: открывается в любом просмотрщике.
// Стандартный шрифт Helvetica не знает кириллицу, поэтому текст латиницей
function makePdf(lines: string[]): Buffer {
  const escape = (text: string) => text.replace(/[\\()]/g, (char) => `\\${char}`);
  const content = [
    'BT /F1 20 Tf 72 760 Td',
    `(${escape(lines[0] ?? '')}) Tj`,
    '/F1 12 Tf',
    ...lines.slice(1).map((line) => `0 -24 Td (${escape(line)}) Tj`),
    'ET',
  ].join('\n');

  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];

  // Таблица xref хранит байтовое смещение каждого объекта — считаем его по мере сборки
  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [];
  objects.forEach((body, index) => {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${index + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xrefOffset = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  pdf += offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('');
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf);
}

// ---------- Данные ----------

const ASSETS = [
  {
    key: 'washer', name: 'Стиральная машина', manufacturer: 'LG', model: 'F2J3HS2W',
    category: AssetCategory.APPLIANCE, price: 42990, purchase: -700, warranty: 25, // гарантия истекает через 25 дней
    serialNumber: 'LG-605KW8821',
  },
  {
    key: 'tv', name: 'Телевизор', manufacturer: 'Samsung', model: 'QE55Q60D',
    category: AssetCategory.ELECTRONICS, price: 79990, purchase: -300, warranty: 430,
  },
  {
    key: 'vacuum', name: 'Робот-пылесос', manufacturer: 'Xiaomi', model: 'Robot Vacuum S10',
    category: AssetCategory.APPLIANCE, price: 24990, purchase: -200, warranty: 165,
    lastService: -90, nextService: 0, notes: 'Фильтр менять раз в 3 месяца',
  },
  {
    key: 'conditioner', name: 'Кондиционер', manufacturer: 'Haier', model: 'HSU-09HPL',
    category: AssetCategory.APPLIANCE, price: 38990, purchase: -500, warranty: 230,
    lastService: -180, nextService: 12,
  },
  {
    key: 'dishwasher', name: 'Посудомоечная машина', manufacturer: 'Bosch', model: 'SMS25AW01R',
    category: AssetCategory.KITCHEN, price: 45990, purchase: -900, warranty: -170, // гарантия уже истекла
  },
  {
    key: 'laptop', name: 'Ноутбук', manufacturer: 'Apple', model: 'MacBook Air 13 M3',
    category: AssetCategory.ELECTRONICS, price: 119990, purchase: -60, warranty: 305,
  },
  {
    key: 'sofa', name: 'Диван', manufacturer: 'IKEA', model: 'KIVIK',
    category: AssetCategory.FURNITURE, price: 54990, purchase: -150, warranty: null,
  },
] as const;

type AssetKey = (typeof ASSETS)[number]['key'];

const DOCUMENTS: {
  title: string; type: DocumentType; asset?: AssetKey; date: number; fileName: string; pdf: string[];
}[] = [
  {
    title: 'Чек на стиральную машину LG', type: DocumentType.RECEIPT, asset: 'washer', date: -700,
    fileName: 'chek-lg-f2j3.pdf', pdf: ['Receipt', 'LG F2J3HS2W washing machine', 'Total: 42 990 RUB', 'Home demo document'],
  },
  {
    title: 'Гарантийный талон телевизора Samsung', type: DocumentType.WARRANTY, asset: 'tv', date: -300,
    fileName: 'garantiya-samsung-qe55.pdf', pdf: ['Warranty card', 'Samsung QE55Q60D', 'Warranty: 24 months', 'Home demo document'],
  },
  {
    title: 'Инструкция робота-пылесоса Xiaomi', type: DocumentType.MANUAL, asset: 'vacuum', date: -200,
    fileName: 'instrukciya-xiaomi-s10.pdf', pdf: ['User manual', 'Xiaomi Robot Vacuum S10', 'Replace the filter every 3 months', 'Home demo document'],
  },
  {
    title: 'Чек на кондиционер Haier', type: DocumentType.RECEIPT, asset: 'conditioner', date: -500,
    fileName: 'chek-haier.pdf', pdf: ['Receipt', 'Haier HSU-09HPL air conditioner', 'Total: 38 990 RUB', 'Home demo document'],
  },
  {
    title: 'Договор на домашний интернет', type: DocumentType.CONTRACT, date: -400,
    fileName: 'dogovor-internet.pdf', pdf: ['Service agreement', 'Home internet 500 Mbit/s', 'Monthly fee: 790 RUB', 'Home demo document'],
  },
  {
    title: 'Чек на ноутбук Apple', type: DocumentType.RECEIPT, asset: 'laptop', date: -60,
    fileName: 'chek-macbook-air.pdf', pdf: ['Receipt', 'Apple MacBook Air 13 M3', 'Total: 119 990 RUB', 'Home demo document'],
  },
];

// Оплаченные платежи за 3 месяца: из них «Оплачено за месяц» и «Платежи по категориям»
const PAID = [
  { title: 'Электричество', category: ExpenseCategory.UTILITIES, amounts: [2840, 3120, 2960], day: 10 },
  { title: 'Вода', category: ExpenseCategory.UTILITIES, amounts: [1080, 1150, 1120], day: 10 },
  { title: 'Квартплата', category: ExpenseCategory.UTILITIES, amounts: [5400, 5400, 5600], day: 15 },
  { title: 'Интернет', category: ExpenseCategory.INTERNET, amounts: [790, 790, 790], day: 5 },
  { title: 'Мобильная связь', category: ExpenseCategory.INTERNET, amounts: [650, 650, 650], day: 3 },
  { title: 'Бытовая химия', category: ExpenseCategory.HOUSEHOLD_GOODS, amounts: [1890, 0, 2350], day: 20 },
  { title: 'Ремонт смесителя', category: ExpenseCategory.REPAIR, amounts: [0, 3500, 0], day: 22 },
];

// Предстоящие платежи (методичка: электричество, интернет, вода)
const UPCOMING = [
  { title: 'Интернет', category: ExpenseCategory.INTERNET, amount: 790, due: 1 },
  { title: 'Электричество', category: ExpenseCategory.UTILITIES, amount: 3050, due: 3 },
  { title: 'Вода', category: ExpenseCategory.UTILITIES, amount: 1140, due: 6 },
  { title: 'Квартплата', category: ExpenseCategory.UTILITIES, amount: 5600, due: 12 },
];

const TASKS: {
  title: string; category: TaskCategory; due: number | null; mine: boolean; asset?: AssetKey; done?: number;
  description?: string;
}[] = [
  { title: 'Заменить фильтр робота-пылесоса', category: TaskCategory.MAINTENANCE, due: 0, mine: true, asset: 'vacuum' },
  { title: 'Оплатить интернет', category: TaskCategory.PAYMENTS, due: 1, mine: false },
  { title: 'Генеральная уборка кухни', category: TaskCategory.CLEANING, due: 3, mine: false },
  {
    title: 'Вызвать мастера на чистку кондиционера', category: TaskCategory.MAINTENANCE, due: 5, mine: true,
    asset: 'conditioner', description: 'Сервис «Климат-Профи», чистка раз в полгода',
  },
  { title: 'Передать показания счётчиков воды', category: TaskCategory.PROPERTY, due: 7, mine: true },
  { title: 'Продлить гарантию на стиральную машину', category: TaskCategory.PROPERTY, due: 14, mine: false, asset: 'washer' },
  { title: 'Почистить фильтр посудомойки', category: TaskCategory.MAINTENANCE, due: -2, mine: true, asset: 'dishwasher', done: -2 },
];

const SHOPPING = [
  { name: 'Молоко', quantity: '2 шт' },
  { name: 'Хлеб', quantity: null },
  { name: 'Таблетки для посудомойки', quantity: '1 упаковка' },
  { name: 'Фильтр для Xiaomi S10', quantity: '2 шт' },
  { name: 'Батарейки AA', quantity: '4 шт', isBought: true },
  { name: 'Губки для посуды', quantity: null, isBought: true },
];

// ---------- Запуск ----------

async function main() {
  const databaseUrl = process.env['DATABASE_URL'];
  if (!databaseUrl) throw new Error('DATABASE_URL не задан');

  // Та же папка, что у StorageService: в контейнере /data/uploads, локально ./uploads
  const storageRoot = resolve(process.env['STORAGE_DIR'] ?? './uploads');

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });

  try {
    // 1. Удаляем прошлый демо-дом: файлы с диска, потом дома (каскадом — всё содержимое) и пользователей
    const oldHouseholds = await prisma.household.findMany({
      where: { memberships: { some: { user: { email: DEMO_EMAIL } } } },
      select: { id: true },
    });
    for (const { id } of oldHouseholds) {
      await rm(resolve(storageRoot, id), { recursive: true, force: true });
    }
    await prisma.household.deleteMany({ where: { id: { in: oldHouseholds.map(({ id }) => id) } } });
    await prisma.user.deleteMany({ where: { email: { in: [DEMO_EMAIL, PARTNER_EMAIL] } } });

    // 2. Пользователи и дом — в той же форме, что создаёт регистрация
    const [passwordHash, partnerHash] = await Promise.all([
      hash(DEMO_PASSWORD, 12),
      hash(randomUUID(), 12), // случайный пароль, которого никто не знает
    ]);

    const demo = await prisma.user.create({ data: { email: DEMO_EMAIL, name: DEMO_NAME, passwordHash } });
    const partner = await prisma.user.create({
      data: { email: PARTNER_EMAIL, name: PARTNER_NAME, passwordHash: partnerHash },
    });

    const household = await prisma.household.create({
      data: {
        name: 'Квартира на Лесной',
        memberships: {
          create: [
            { userId: demo.id, role: 'OWNER' },
            { userId: partner.id, role: 'MEMBER' },
          ],
        },
      },
    });
    const base = { householdId: household.id, createdById: demo.id };

    // 3. Имущество
    const assetIds = {} as Record<AssetKey, string>;
    for (const asset of ASSETS) {
      const created = await prisma.asset.create({
        data: {
          ...base,
          name: asset.name,
          category: asset.category,
          manufacturer: asset.manufacturer,
          model: asset.model,
          price: asset.price,
          purchaseDate: day(asset.purchase),
          warrantyUntil: asset.warranty === null ? null : day(asset.warranty),
          serialNumber: 'serialNumber' in asset ? asset.serialNumber : null,
          notes: 'notes' in asset ? asset.notes : null,
          lastServiceAt: 'lastService' in asset ? day(asset.lastService) : null,
          nextServiceAt: 'nextService' in asset ? day(asset.nextService) : null,
        },
      });
      assetIds[asset.key] = created.id;
    }

    // 4. Документы: настоящий PDF на диске + запись в БД, ключ как у StorageService
    for (const document of DOCUMENTS) {
      const bytes = makePdf(document.pdf);
      const fileKey = `${household.id}/${randomUUID()}.pdf`;
      const path = resolve(storageRoot, fileKey);
      await mkdir(dirname(path), { recursive: true });
      await writeFile(path, bytes);

      await prisma.document.create({
        data: {
          ...base,
          title: document.title,
          type: document.type,
          assetId: document.asset ? assetIds[document.asset] : null,
          documentDate: day(document.date),
          fileKey,
          fileName: document.fileName,
          mimeType: 'application/pdf',
          sizeBytes: bytes.length,
        },
      });
    }

    // 5. Платежи. Оплаченные — вместе с расходом, как делает pay(): один платёж → один расход.
    //    Так сумма совпадёт и в «Финансах», и у AI, пока он считает по расходам
    for (const payment of PAID) {
      for (const [index, amount] of payment.amounts.entries()) {
        if (amount === 0) continue;
        const paidAt = paidIn(index - 2, payment.day); // index 0 → позапрошлый месяц, 2 → текущий
        await prisma.payment.create({
          data: {
            ...base,
            title: payment.title,
            amount,
            category: payment.category,
            dueDate: new Date(toDateKey(paidAt)),
            status: 'PAID',
            paidAt,
            expense: {
              create: { ...base, title: payment.title, amount, category: payment.category, date: paidAt },
            },
          },
        });
      }
    }

    for (const payment of UPCOMING) {
      await prisma.payment.create({
        data: { ...base, title: payment.title, amount: payment.amount, category: payment.category, dueDate: day(payment.due) },
      });
    }

    // 5б. Автокредит: график как у POST …/credits (creditSchedule), 25-го числа, начат 8 месяцев назад.
    //     Платежи прошлых месяцев оплачены — у кредита виден прогресс (8 из 24 = 33%).
    //     Текущий месяц не трогаем: «Оплачено за месяц» в демо остаётся прежним (docs/DEMO.md)
    const CREDIT_PAID_MONTHS = 8;
    const creditStart = new Date(Date.UTC(todayYear, todayMonth - 1 - CREDIT_PAID_MONTHS, 25));
    const credit = await prisma.credit.create({
      data: {
        ...base,
        title: 'Автокредит',
        totalAmount: 600_000,
        monthlyAmount: 25_000,
        firstDueDate: creditStart,
      },
    });
    const schedule = creditSchedule(600_000, 25_000, creditStart.toISOString());
    for (const [index, item] of schedule.entries()) {
      const isPaid = index < CREDIT_PAID_MONTHS;
      const title = `Автокредит · ${item.number}/${schedule.length}`;
      const paidAt = new Date(`${item.dueDate}T09:00:00.000Z`); // 12:00 МСК в день платежа
      await prisma.payment.create({
        data: {
          ...base,
          creditId: credit.id,
          title,
          amount: item.amount,
          category: ExpenseCategory.CREDIT,
          dueDate: new Date(item.dueDate),
          ...(isPaid && {
            status: 'PAID' as const,
            paidAt,
            expense: { create: { ...base, title, amount: item.amount, category: ExpenseCategory.CREDIT, date: paidAt } },
          }),
        },
      });
    }

    // 6. Задачи: mine — «Я», иначе null — «Семья»
    for (const task of TASKS) {
      await prisma.task.create({
        data: {
          ...base,
          title: task.title,
          description: task.description ?? null,
          category: task.category,
          dueDate: task.due === null ? null : day(task.due),
          assigneeId: task.mine ? demo.id : null,
          assetId: task.asset ? assetIds[task.asset] : null,
          status: task.done === undefined ? 'TODO' : 'DONE',
          completedAt: task.done === undefined ? null : new Date(now.getTime() + task.done * DAY_MS),
        },
      });
    }

    // 7. Покупки
    await prisma.shoppingItem.createMany({
      data: SHOPPING.map((item) => ({
        ...base,
        name: item.name,
        quantity: item.quantity,
        isBought: 'isBought' in item ? item.isBought : false,
      })),
    });

    console.log(
      `Seed готов: ${DEMO_EMAIL} / ${DEMO_PASSWORD}, дом «${household.name}». ` +
        `Имущество ${ASSETS.length}, документы ${DOCUMENTS.length}, задачи ${TASKS.length}, покупки ${SHOPPING.length}.`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error('Seed упал:', error);
  process.exitCode = 1;
});
