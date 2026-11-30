import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { setupApp } from '../src/setup-app.js';

// e2e нужен запущенный Postgres: docker compose up -d db
// Два настоящих аккаунта: Лев и чужой. Проверяем guards, Zod и изоляцию домов.
describe('Expenses API (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let lev: ReturnType<typeof request.agent>;
  let stranger: ReturnType<typeof request.agent>;
  let levHome: string;
  let strangerHome: string;
  let expenseId: string;

  const stamp = Date.now();
  const emails = [`exp-lev-${stamp}@example.com`, `exp-stranger-${stamp}@example.com`];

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
    // Расходы удалятся каскадом вместе с домами
    await prisma.household.deleteMany({ where: { id: { in: [levHome, strangerHome] } } });
    await prisma.user.deleteMany({ where: { email: { in: emails } } });
    await app.close();
  });

  const url = (hid: string, id = '') => `/api/households/${hid}/expenses${id ? `/${id}` : ''}`;

  it('без cookie → 401', () => {
    return request(app.getHttpServer()).get(url(levHome)).expect(401);
  });

  it('POST → 201, строки из формы приведены к типам', async () => {
    const res = await lev
      .post(url(levHome))
      .send({ title: ' Продукты ', amount: '1500', category: 'GROCERIES', date: '2026-12-01' })
      .expect(201);
    expect(res.body).toMatchObject({ title: 'Продукты', amount: 1500, category: 'GROCERIES', householdId: levHome });
    expenseId = res.body.id;
  });

  it('POST с неверным телом → 400', () => {
    return lev.post(url(levHome)).send({ title: '', amount: 0, category: 'FOOD', date: '01.12.2026' }).expect(400);
  });

  it('GET список с фильтрами из query', async () => {
    const all = await lev.get(url(levHome)).expect(200);
    expect(all.body).toHaveLength(1);
    const none = await lev.get(url(levHome)).query({ category: 'REPAIR' }).expect(200);
    expect(none.body).toHaveLength(0);
    const later = await lev.get(url(levHome)).query({ from: '2026-12-02' }).expect(200);
    expect(later.body).toHaveLength(0);
  });

  it('фильтр to включает весь последний день по Москве', async () => {
    const late = await lev
      .post(url(levHome))
      .send({ title: 'Поздний', amount: 1, category: 'OTHER', date: '2026-12-31T15:00:00+03:00' })
      .expect(201);
    const res = await lev.get(url(levHome)).query({ from: '2026-12-31', to: '2026-12-31' }).expect(200);
    expect(res.body.map((e: { id: string }) => e.id)).toEqual([late.body.id]);
    await lev.delete(url(levHome, late.body.id)).expect(204);
  });

  it('PATCH меняет только присланные поля', async () => {
    const res = await lev.patch(url(levHome, expenseId)).send({ amount: 2000 }).expect(200);
    expect(res.body).toMatchObject({ title: 'Продукты', amount: 2000 });
  });

  it('чужой дом → 403 (HouseholdMemberGuard)', () => {
    return stranger.get(url(levHome)).expect(403);
  });

  it('чужой расход через свой дом → 404 (IDOR)', async () => {
    await stranger.get(url(strangerHome, expenseId)).expect(404);
    await stranger.patch(url(strangerHome, expenseId)).send({ amount: 1 }).expect(404);
    await stranger.delete(url(strangerHome, expenseId)).expect(404);
  });

  it('GET summary: месяц по Москве, категории, среднее за 3 прошлых месяца', async () => {
    const add = (agent: typeof lev, hid: string, amount: number, category: string, date: string) =>
      agent.post(url(hid)).send({ title: 'Тест', amount, category, date }).expect(201);

    // Декабрь: уже есть «Продукты» 2000 от 01.12 (после PATCH)
    await add(lev, levHome, 5000, 'REPAIR', '2026-12-15');
    await add(lev, levHome, 100, 'GROCERIES', '2026-12-31T23:30:00+03:00'); // 31.12 23:30 МСК — ещё декабрь
    await add(lev, levHome, 999, 'GROCERIES', '2027-01-01T00:30:00+03:00'); // 01.01 00:30 МСК — уже январь
    await add(lev, levHome, 3000, 'UTILITIES', '2026-11-10'); // ноябрь → в среднее за 3 месяца
    await add(stranger, strangerHome, 7777, 'REPAIR', '2026-12-10'); // чужой дом — не считается

    const res = await lev.get(`${url(levHome)}/summary`).query({ month: '2026-12' }).expect(200);
    expect(res.body).toEqual({
      total: 7100,
      byCategory: [
        { category: 'REPAIR', total: 5000 },
        { category: 'GROCERIES', total: 2100 },
      ],
      averageLast3Months: 1000,
    });
  });

  it('GET summary с неверным месяцем → 400', () => {
    return lev.get(`${url(levHome)}/summary`).query({ month: '2026-13' }).expect(400);
  });

  it('DELETE → 204, потом 404', async () => {
    await lev.delete(url(levHome, expenseId)).expect(204);
    await lev.get(url(levHome, expenseId)).expect(404);
  });
});
