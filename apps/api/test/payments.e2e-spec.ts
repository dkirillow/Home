import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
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
});
