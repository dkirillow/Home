import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { toDateKey } from '@home/shared';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { setupApp } from '../src/setup-app.js';

// e2e нужен запущенный Postgres: docker compose up -d db
// Наполняем дом через настоящие роуты (и имущество с документом — напрямую в БД),
// потом проверяем, что главная сосчитала всё правильно.
describe('Dashboard API (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let lev: ReturnType<typeof request.agent>;
  let stranger: ReturnType<typeof request.agent>;
  let levHome: string;
  let levId: string;
  let strangerHome: string;

  const stamp = Date.now();
  const emails = [`dash-lev-${stamp}@example.com`, `dash-stranger-${stamp}@example.com`];

  const DAY = 24 * 60 * 60 * 1000;
  const dayKey = (shift: number) => toDateKey(new Date(Date.now() + shift * DAY));
  const atDay = (shift: number) => new Date(`${dayKey(shift)}T00:00:00Z`); // как dateInput сохраняет даты

  const register = async (agent: ReturnType<typeof request.agent>, email: string) => {
    const res = await agent.post('/api/auth/register').send({ email, password: 'test12345', name: 'Тест' }).expect(201);
    return { userId: res.body.user.id as string, householdId: res.body.households[0].id as string };
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    setupApp(app);
    await app.init();
    prisma = app.get(PrismaService);

    lev = request.agent(app.getHttpServer());
    stranger = request.agent(app.getHttpServer());
    ({ userId: levId, householdId: levHome } = await register(lev, emails[0]!));
    strangerHome = (await register(stranger, emails[1]!)).householdId;
  });

  afterAll(async () => {
    await prisma.household.deleteMany({ where: { id: { in: [levHome, strangerHome] } } });
    await prisma.user.deleteMany({ where: { email: { in: emails } } });
    await app.close();
  });

  const url = (hid: string, section: string) => `/api/households/${hid}/${section}`;

  it('пустой дом: нули и пустые события', async () => {
    const res = await lev.get(url(levHome, 'dashboard')).expect(200);
    expect(res.body).toEqual({
      assets: { total: 0, warrantiesExpiringSoon: 0 },
      finances: { paidThisMonth: 0, upcomingPayments: 0 },
      documents: { total: 0 },
      tasks: { active: 0, today: 0 },
      upcomingEvents: [],
    });
  });

  it('считает все разделы и собирает ближайшие события по дате', async () => {
    // Финансы: расход сегодня; платёж через 3 дня и оплаченный платёж (не считается)
    await lev.post(url(levHome, 'expenses')).send({ title: 'Продукты', amount: 2500, category: 'GROCERIES', date: dayKey(0) }).expect(201);
    await lev.post(url(levHome, 'payments')).send({ title: 'Интернет', amount: 600, dueDate: dayKey(3) }).expect(201);
    const paid = await lev.post(url(levHome, 'payments')).send({ title: 'Свет', amount: 900, dueDate: dayKey(1) }).expect(201);
    await lev.post(url(levHome, `payments/${paid.body.id}/pay`)).expect(200);

    // Дела: на сегодня, через неделю, через месяц (в события не попадает)
    await lev.post(url(levHome, 'tasks')).send({ title: 'Полить цветы', dueDate: dayKey(0) }).expect(201);
    await lev.post(url(levHome, 'tasks')).send({ title: 'Заменить фильтр', dueDate: dayKey(7) }).expect(201);
    await lev.post(url(levHome, 'tasks')).send({ title: 'Через месяц', dueDate: dayKey(40) }).expect(201);

    // Имущество: гарантия через 10 дней, обслуживание через 5, гарантия через год
    const base = { householdId: levHome, createdById: levId };
    const fridge = await prisma.asset.create({ data: { ...base, name: 'Холодильник', warrantyUntil: atDay(10) } });
    const boiler = await prisma.asset.create({ data: { ...base, name: 'Котёл', nextServiceAt: atDay(5) } });
    await prisma.asset.create({ data: { ...base, name: 'Телевизор', warrantyUntil: atDay(365) } });
    await prisma.document.create({
      data: { ...base, title: 'Чек', fileKey: `${levHome}/${stamp}.pdf`, fileName: 'чек.pdf', mimeType: 'application/pdf', sizeBytes: 1 },
    });

    const res = await lev.get(url(levHome, 'dashboard')).expect(200);

    expect(res.body).toMatchObject({
      assets: { total: 3, warrantiesExpiringSoon: 1 },
      finances: { paidThisMonth: 900, upcomingPayments: 1 }, // только оплаченный «Свет»; ручной расход 2500 не считается; PENDING — только «Интернет»
      documents: { total: 1 },
      tasks: { active: 3, today: 1 },
    });
    expect(res.body.upcomingEvents.map((e: { kind: string; title: string }) => `${e.kind}: ${e.title}`)).toEqual([
      'task: Полить цветы',
      'payment: Интернет',
      'service: Обслуживание: Котёл',
      'task: Заменить фильтр',
      'warranty: Гарантия: Холодильник',
    ]);
    const [, payment, service] = res.body.upcomingEvents;
    expect(payment).toMatchObject({ amount: 600, href: '/finances' });
    expect(service).toMatchObject({ href: `/inventory/${boiler.id}` });
    expect(service).not.toHaveProperty('amount');
    expect(res.body.upcomingEvents.at(-1).href).toBe(`/inventory/${fridge.id}`);
  });

  it('чужой: дом Льва → 403; на своей главной ничего от Льва не видно', async () => {
    await stranger.get(url(levHome, 'dashboard')).expect(403);
    const own = await stranger.get(url(strangerHome, 'dashboard')).expect(200);
    expect(own.body.assets.total).toBe(0);
    expect(own.body.upcomingEvents).toEqual([]);
  });
});
