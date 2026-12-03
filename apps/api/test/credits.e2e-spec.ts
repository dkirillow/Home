import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { toDateKey } from '@home/shared';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { setupApp } from '../src/setup-app.js';

// e2e нужен запущенный Postgres: docker compose up -d db
describe('Credits API (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let lev: ReturnType<typeof request.agent>;
  let stranger: ReturnType<typeof request.agent>;
  let levHome: string;
  let strangerHome: string;

  const stamp = Date.now();
  const emails = [`credit-lev-${stamp}@example.com`, `credit-stranger-${stamp}@example.com`];

  // Первый платёж — завтра по Москве, чтобы тест не зависел от даты запуска
  const tomorrow = toDateKey(new Date(Date.now() + 24 * 60 * 60 * 1000));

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

  const url = (hid: string, path = '') => `/api/households/${hid}/credits${path}`;
  const mortgage = { title: 'Ипотека', totalAmount: '2010000', monthlyAmount: '40000', firstDueDate: tomorrow };

  it('POST → 201: весь график сразу, остаток — последним платежом, категория CREDIT', async () => {
    const res = await lev.post(url(levHome)).send(mortgage).expect(201);
    expect(res.body).toMatchObject({ title: 'Ипотека', totalAmount: 2_010_000, paymentsCount: 51, paidAmount: 0, paidCount: 0 });

    const payments = await prisma.payment.findMany({ where: { creditId: res.body.id }, orderBy: { dueDate: 'asc' } });
    expect(payments).toHaveLength(51);
    expect(payments.every((payment) => payment.category === 'CREDIT' && payment.status === 'PENDING')).toBe(true);
    expect(payments[0]?.title).toBe('Ипотека · 1/51');
    expect(payments.at(-1)?.amount).toBe(10_000);
    expect(res.body.nextPayment).toMatchObject({ id: payments[0]?.id, amount: 40_000 });
  });

  it('оплата платежа графика двигает прогресс и ближайший платёж', async () => {
    const [credit] = (await lev.get(url(levHome)).expect(200)).body;
    await lev.post(`/api/households/${levHome}/payments/${credit.nextPayment.id}/pay`).expect(200);

    const [after] = (await lev.get(url(levHome)).expect(200)).body;
    expect(after).toMatchObject({ paidAmount: 40_000, paidCount: 1 });
    expect(after.nextPayment.id).not.toBe(credit.nextPayment.id);
  });

  it('платёж больше суммы кредита и первый платёж в прошлом → 400', async () => {
    await lev.post(url(levHome)).send({ ...mortgage, monthlyAmount: '3000000' }).expect(400);
    await lev.post(url(levHome)).send({ ...mortgage, firstDueDate: '2020-01-01' }).expect(400);
  });

  it('чужой дом: список 403, удаление чужого кредита 404', async () => {
    const [credit] = (await lev.get(url(levHome)).expect(200)).body;
    await stranger.get(url(levHome)).expect(403);
    await stranger.delete(url(strangerHome, `/${credit.id}`)).expect(404);
  });

  it('DELETE → 204: неоплаченные платежи удалены, оплаченный остался в истории', async () => {
    const [credit] = (await lev.get(url(levHome)).expect(200)).body;
    await lev.delete(url(levHome, `/${credit.id}`)).expect(204);

    expect(await prisma.payment.count({ where: { creditId: credit.id } })).toBe(0);
    const paid = await prisma.payment.findMany({ where: { householdId: levHome, status: 'PAID' } });
    expect(paid).toHaveLength(1);
    expect(paid[0]).toMatchObject({ title: 'Ипотека · 1/51', creditId: null });
    expect((await lev.get(url(levHome)).expect(200)).body).toEqual([]);
  });
});
