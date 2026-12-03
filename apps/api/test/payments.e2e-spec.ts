import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { toDateKey } from '@home/shared';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { setupApp } from '../src/setup-app.js';

// e2e нужен запущенный Postgres: docker compose up -d db
describe('Payments API (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let lev: ReturnType<typeof request.agent>;
  let stranger: ReturnType<typeof request.agent>;
  let levHome: string;
  let strangerHome: string;

  const stamp = Date.now();
  const emails = [`pay-lev-${stamp}@example.com`, `pay-stranger-${stamp}@example.com`];

  const register = async (agent: ReturnType<typeof request.agent>, email: string): Promise<string> => {
    const res = await agent.post('/api/auth/register').send({ email, password: 'test12345', name: 'Тест' }).expect(201);
    return res.body.households[0].id as string;
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    setupApp(app);
    await app.init();
    prisma = app.get(PrismaService);

    lev = request.agent(app.getHttpServer());
    stranger = request.agent(app.getHttpServer());
    levHome = await register(lev, emails[0]!);
    strangerHome = await register(stranger, emails[1]!);
  });

  afterAll(async () => {
    await prisma.household.deleteMany({ where: { id: { in: [levHome, strangerHome] } } });
    await prisma.user.deleteMany({ where: { email: { in: emails } } });
    await app.close();
  });

  const url = (hid: string, path = '') => `/api/households/${hid}/payments${path}`;
  const createPayment = async (title: string, dueDate: string): Promise<string> => {
    const res = await lev.post(url(levHome)).send({ title, amount: '1800', dueDate }).expect(201);
    return res.body.id as string;
  };
  const expensesOf = (paymentId: string) => prisma.expense.count({ where: { paymentId } });

  it('POST → 201: PENDING, категория по умолчанию UTILITIES', async () => {
    const res = await lev.post(url(levHome)).send({ title: 'Интернет', amount: 600, dueDate: '2026-12-10' }).expect(201);
    expect(res.body).toMatchObject({ status: 'PENDING', category: 'UTILITIES', amount: 600, paidAt: null });
  });

  it('GET сортирует по сроку и фильтрует по статусу', async () => {
    await createPayment('Вода', '2026-12-05');
    const res = await lev.get(url(levHome)).query({ status: 'PENDING' }).expect(200);
    expect(res.body.map((p: { title: string }) => p.title)).toEqual(['Вода', 'Интернет']);
    await lev.get(url(levHome)).query({ status: 'LATE' }).expect(400);
  });

  it('pay → платёж PAID и расход с той же суммой', async () => {
    const id = await createPayment('Электричество', '2026-12-15');
    const res = await lev.post(url(levHome, `/${id}/pay`)).expect(200);
    expect(res.body.payment).toMatchObject({ id, status: 'PAID' });
    expect(res.body.payment.paidAt).not.toBeNull();
    expect(res.body.expense).toMatchObject({ paymentId: id, amount: 1800, category: 'UTILITIES', title: 'Электричество' });
  });

  it('двойной pay подряд → один расход, тот же id', async () => {
    const id = await createPayment('Газ', '2026-12-20');
    const first = await lev.post(url(levHome, `/${id}/pay`)).expect(200);
    const second = await lev.post(url(levHome, `/${id}/pay`)).expect(200);
    expect(second.body.expense.id).toBe(first.body.expense.id);
    expect(await expensesOf(id)).toBe(1);
  });

  // Запросы уходят одновременно, но на практике транзакции обычно успевают пройти
  // по очереди. Гонку детерминированно проверяют unit-тест (ветка P2002) и тест ниже.
  it('5 pay одновременно → всё равно один расход', async () => {
    const id = await createPayment('Капремонт', '2026-12-25');
    const results = await Promise.all(Array.from({ length: 5 }, () => lev.post(url(levHome, `/${id}/pay`))));
    expect(results.map((r) => r.status)).toEqual([200, 200, 200, 200, 200]);
    expect(new Set(results.map((r) => r.body.expense.id)).size).toBe(1);
    expect(await expensesOf(id)).toBe(1);
  });

  it('страховка от гонки: БД не даёт создать второй расход на тот же платёж (P2002)', async () => {
    const id = await createPayment('Вывоз мусора', '2026-12-27');
    await lev.post(url(levHome, `/${id}/pay`)).expect(200);
    const duplicate = { householdId: levHome, createdById: 'test', title: 'Дубль', amount: 1, category: 'OTHER' as const, date: new Date(), paymentId: id };
    await expect(prisma.expense.create({ data: duplicate })).rejects.toMatchObject({ code: 'P2002' });
  });

  it('чужой: дом → 403, платёж через свой дом → 404, расход не создаётся', async () => {
    const id = await createPayment('Охрана', '2026-12-28');
    await stranger.get(url(levHome)).expect(403);
    await stranger.post(url(strangerHome, `/${id}/pay`)).expect(404);
    await stranger.patch(url(strangerHome, `/${id}`)).send({ amount: 1 }).expect(404);
    expect(await expensesOf(id)).toBe(0);
  });

  it('DELETE оплаченного платежа: 204, а расход остаётся', async () => {
    const id = await createPayment('Домофон', '2026-12-30');
    const paid = await lev.post(url(levHome, `/${id}/pay`)).expect(200);
    await lev.delete(url(levHome, `/${id}`)).expect(204);
    const expense = await prisma.expense.findUnique({ where: { id: paid.body.expense.id } });
    expect(expense).toMatchObject({ paymentId: null, amount: 1800 });
    // Платежа больше нет — расход стал обычным, его снова можно править
    await lev.patch(`/api/households/${levHome}/expenses/${paid.body.expense.id}`).send({ amount: 1 }).expect(200);
  });

  it('PATCH оплаченного платежа меняет и расход; сам расход напрямую не правится и не удаляется', async () => {
    const id = await createPayment('Отопление', '2026-12-29');
    const paid = await lev.post(url(levHome, `/${id}/pay`)).expect(200);
    const expenseUrl = `/api/households/${levHome}/expenses/${paid.body.expense.id}`;

    await lev.patch(url(levHome, `/${id}`)).send({ amount: '2100', title: 'Отопление, декабрь' }).expect(200);
    const expense = await lev.get(expenseUrl).expect(200);
    expect(expense.body).toMatchObject({ amount: 2100, title: 'Отопление, декабрь', paymentId: id });

    await lev.patch(expenseUrl).send({ amount: 1 }).expect(409);
    await lev.delete(expenseUrl).expect(409);
    expect(await expensesOf(id)).toBe(1);
  });

  // Дни по Москве относительно сегодня: dayKey(-1) — вчера
  const dayKey = (shift: number) => toDateKey(new Date(Date.now() + shift * 86_400_000));

  it('срок в прошлом: POST → 400, сегодня → 201', async () => {
    await lev.post(url(levHome)).send({ title: 'Вчерашний', amount: 100, dueDate: dayKey(-1) }).expect(400);
    await lev.post(url(levHome)).send({ title: 'Сегодняшний', amount: 100, dueDate: dayKey(0) }).expect(201);
  });

  it('просроченный платёж можно править без смены срока, а перенести срок в прошлое нельзя', async () => {
    // Просрочка возникает сама со временем — создаём её напрямую в БД
    const overdue = await prisma.payment.create({
      data: {
        householdId: levHome,
        createdById: (await prisma.user.findFirstOrThrow({ where: { email: emails[0]! } })).id,
        title: 'Просроченный',
        amount: 300,
        dueDate: new Date(`${dayKey(-5)}T00:00:00Z`),
      },
    });

    // Форма шлёт все поля, включая неизменённый старый срок — это не ошибка
    await lev.patch(url(levHome, `/${overdue.id}`)).send({ title: 'Просроченный, переименован', dueDate: dayKey(-5) }).expect(200);
    await lev.patch(url(levHome, `/${overdue.id}`)).send({ dueDate: dayKey(-2) }).expect(400);
    await lev.patch(url(levHome, `/${overdue.id}`)).send({ dueDate: dayKey(2) }).expect(200);
  });

  it('summary: только PAID, месяц по дню оплаты, категории; чужой дом → 403', async () => {
    const summary = async (month?: string) =>
      (await lev.get(url(levHome, '/summary')).query(month ? { month } : {}).expect(200)).body as {
        month: string;
        total: number;
        byCategory: { category: string; total: number }[];
      };

    const before = await summary();
    expect(before.month).toBe(dayKey(0).slice(0, 7));

    // Неоплаченный платёж в сумму не входит, оплаченный — входит в своей категории
    await lev.post(url(levHome)).send({ title: 'Ещё не оплачен', amount: 777, dueDate: dayKey(1) }).expect(201);
    const internet = await lev.post(url(levHome)).send({ title: 'Интернет', amount: 500, category: 'INTERNET', dueDate: dayKey(1) }).expect(201);
    await lev.post(url(levHome, `/${internet.body.id}/pay`)).expect(200);

    const after = await summary();
    expect(after.total).toBe(before.total + 500);
    expect(after.byCategory).toContainEqual({ category: 'INTERNET', total: 500 });

    // Оплату «переносим» в прошлый месяц: из текущего уходит, в прошлом появляется
    const lastMonthDay = new Date(`${dayKey(0).slice(0, 7)}-01T12:00:00Z`);
    lastMonthDay.setUTCDate(0); // последний день прошлого месяца
    await prisma.payment.update({ where: { id: internet.body.id }, data: { paidAt: lastMonthDay } });

    expect((await summary()).total).toBe(before.total);
    const previous = await summary(toDateKey(lastMonthDay).slice(0, 7));
    expect(previous.byCategory).toContainEqual({ category: 'INTERNET', total: 500 });

    await lev.get(url(levHome, '/summary')).query({ month: '2026-13' }).expect(400);
    await lev.get(url(strangerHome, '/summary')).expect(403);
  });

  // «Период» в форме платежа: подписка на N месяцев — серия с общим seriesId
  describe('периодический платёж', () => {
    const series = (seriesId: string) =>
      prisma.payment.findMany({ where: { seriesId }, orderBy: { dueDate: 'asc' } });

    it('months: 3 → три платежа по месяцам, ответ — первый', async () => {
      const res = await lev
        .post(url(levHome))
        .send({ title: 'Netflix', amount: '990', category: 'OTHER', dueDate: '2027-01-31', months: '3' })
        .expect(201);
      expect(res.body).toMatchObject({ title: 'Netflix', important: false });
      expect(res.body.seriesId).toEqual(expect.any(String));

      const payments = await series(res.body.seriesId);
      expect(payments.map((payment) => toDateKey(payment.dueDate))).toEqual(['2027-01-31', '2027-02-28', '2027-03-31']);
      expect(payments.every((payment) => payment.amount === 990 && payment.category === 'OTHER')).toBe(true);
    });

    it('без months — разовый платёж, seriesId = null; months больше 120 → 400', async () => {
      const res = await lev.post(url(levHome)).send({ title: 'Разовый', amount: 100, dueDate: '2027-01-10' }).expect(201);
      expect(res.body.seriesId).toBeNull();
      await lev.post(url(levHome)).send({ title: 'X', amount: 1, dueDate: '2027-01-10', months: 121 }).expect(400);
    });

    it('звёздочка у одного платежа серии ставится на все неоплаченные', async () => {
      const res = await lev.post(url(levHome)).send({ title: 'Spotify', amount: 300, dueDate: '2027-02-05', months: 3 }).expect(201);
      await lev.patch(url(levHome, `/${res.body.id}`)).send({ important: true }).expect(200);
      expect((await series(res.body.seriesId)).every((payment) => payment.important)).toBe(true);
    });

    it('удаление: этот и все следующие неоплаченные; оплаченный и более ранние остаются', async () => {
      const res = await lev.post(url(levHome)).send({ title: 'Спортзал', amount: 2500, dueDate: '2027-03-01', months: 4 }).expect(201);
      const [first, second, third] = await series(res.body.seriesId);
      await lev.post(url(levHome, `/${first!.id}/pay`)).expect(200);

      await lev.delete(url(levHome, `/${third!.id}`)).expect(204);
      const left = await series(res.body.seriesId);
      expect(left.map((payment) => payment.id)).toEqual([first!.id, second!.id]);
    });
  });
});
