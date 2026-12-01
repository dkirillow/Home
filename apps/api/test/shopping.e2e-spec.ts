import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { setupApp } from '../src/setup-app.js';

// e2e нужен запущенный Postgres: docker compose up -d db
describe('Shopping API (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let lev: ReturnType<typeof request.agent>;
  let stranger: ReturnType<typeof request.agent>;
  let levHome: string;
  let strangerHome: string;

  const stamp = Date.now();
  const emails = [`shop-lev-${stamp}@example.com`, `shop-stranger-${stamp}@example.com`];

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

  const url = (hid: string, id = '') => `/api/households/${hid}/shopping${id ? `/${id}` : ''}`;
  const add = async (name: string, quantity?: string): Promise<string> => {
    const res = await lev.post(url(levHome)).send({ name, quantity }).expect(201);
    return res.body.id as string;
  };
  const names = async () => (await lev.get(url(levHome)).expect(200)).body.map((i: { name: string }) => i.name);

  it('POST → 201: не куплено; пустое количество из формы → null', async () => {
    const res = await lev.post(url(levHome)).send({ name: 'Хлеб', quantity: '' }).expect(201);
    expect(res.body).toMatchObject({ name: 'Хлеб', quantity: null, isBought: false });
    await lev.post(url(levHome)).send({ name: '' }).expect(400);
  });

  it('PATCH isBought → купленное уходит вниз списка', async () => {
    const milk = await add('Молоко', '2 шт');
    await add('Яйца', '10 шт');
    expect(await names()).toEqual(['Яйца', 'Молоко', 'Хлеб']); // новые сверху

    const res = await lev.patch(url(levHome, milk)).send({ isBought: true }).expect(200);
    expect(res.body).toMatchObject({ isBought: true, quantity: '2 шт' }); // остальные поля не тронуты
    expect(await names()).toEqual(['Яйца', 'Хлеб', 'Молоко']);
  });

  it('чужой: дом → 403, покупка через свой дом → 404', async () => {
    const id = await add('Сыр');
    await stranger.get(url(levHome)).expect(403);
    await stranger.patch(url(strangerHome, id)).send({ isBought: true }).expect(404);
    await stranger.delete(url(strangerHome, id)).expect(404);
    expect((await stranger.get(url(strangerHome)).expect(200)).body).toEqual([]);
  });

  it('DELETE → 204, позиции больше нет в списке', async () => {
    const id = await add('Удалить меня');
    await lev.delete(url(levHome, id)).expect(204);
    expect(await names()).not.toContain('Удалить меня');
    await lev.delete(url(levHome, id)).expect(404);
  });
});
