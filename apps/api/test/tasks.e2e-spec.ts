import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { toDateKey } from '@home/shared';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { setupApp } from '../src/setup-app.js';

// e2e нужен запущенный Postgres: docker compose up -d db
describe('Tasks API (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let lev: ReturnType<typeof request.agent>;
  let stranger: ReturnType<typeof request.agent>;
  let levHome: string;
  let levId: string;
  let strangerHome: string;
  let strangerId: string;

  const stamp = Date.now();
  const emails = [`task-lev-${stamp}@example.com`, `task-stranger-${stamp}@example.com`];

  // Даты относительно сегодняшнего дня по Москве: тест не сломается завтра
  const DAY = 24 * 60 * 60 * 1000;
  const dayKey = (shift: number) => toDateKey(new Date(Date.now() + shift * DAY));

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
    ({ userId: strangerId, householdId: strangerHome } = await register(stranger, emails[1]!));
  });

  afterAll(async () => {
    await prisma.household.deleteMany({ where: { id: { in: [levHome, strangerHome] } } });
    await prisma.user.deleteMany({ where: { email: { in: emails } } });
    await app.close();
  });

  const url = (hid: string, path = '') => `/api/households/${hid}/tasks${path}`;
  const create = async (title: string, extra: Record<string, unknown> = {}): Promise<string> => {
    const res = await lev.post(url(levHome)).send({ title, ...extra }).expect(201);
    return res.body.id as string;
  };
  const titles = (res: request.Response) => res.body.map((t: { title: string }) => t.title);

  it('POST → 201: TODO, категория OTHER, пустая форма → null', async () => {
    const res = await lev.post(url(levHome)).send({ title: 'Без срока', description: '', dueDate: '' }).expect(201);
    expect(res.body).toMatchObject({ status: 'TODO', category: 'OTHER', description: null, dueDate: null, completedAt: null });
  });

  it('фильтры today / upcoming по Москве и сортировка по сроку', async () => {
    // Просрочка возникает со временем, задним числом её создать нельзя — кладём напрямую в БД
    await prisma.task.create({
      data: { householdId: levHome, createdById: levId, title: 'Просрочено', dueDate: new Date(`${dayKey(-2)}T00:00:00Z`) },
    });
    await create('Сегодня', { dueDate: dayKey(0) });
    await create('Через неделю', { dueDate: dayKey(7) });
    await create('Завтра', { dueDate: dayKey(1) });

    expect(titles(await lev.get(url(levHome)).query({ filter: 'today' }).expect(200))).toEqual(['Просрочено', 'Сегодня']);
    expect(titles(await lev.get(url(levHome)).query({ filter: 'upcoming' }).expect(200))).toEqual(['Завтра', 'Через неделю']);
    // «Все»: по сроку, задача без срока — в конце
    expect(titles(await lev.get(url(levHome)).expect(200)).at(-1)).toBe('Без срока');
    await lev.get(url(levHome)).query({ filter: 'later' }).expect(400);
  });

  it('PATCH DONE ставит completedAt и переносит в done; TODO возвращает обратно', async () => {
    const id = await create('Заменить фильтр', { dueDate: dayKey(0) });

    const done = await lev.patch(url(levHome, `/${id}`)).send({ status: 'DONE' }).expect(200);
    expect(done.body.completedAt).not.toBeNull();
    expect(titles(await lev.get(url(levHome)).query({ filter: 'done' }))).toContain('Заменить фильтр');
    expect(titles(await lev.get(url(levHome)).query({ filter: 'today' }))).not.toContain('Заменить фильтр');

    const back = await lev.patch(url(levHome, `/${id}`)).send({ status: 'TODO' }).expect(200);
    expect(back.body).toMatchObject({ status: 'TODO', completedAt: null });
  });

  it('GET stats: активные, на сегодня, выполнено за неделю', async () => {
    const id = await create('Полить цветы', { dueDate: dayKey(0) });
    await lev.patch(url(levHome, `/${id}`)).send({ status: 'DONE' }).expect(200);

    const all = (await lev.get(url(levHome)).expect(200)).body as { status: string }[];
    const today = (await lev.get(url(levHome)).query({ filter: 'today' }).expect(200)).body as unknown[];
    const stats = await lev.get(url(levHome, '/stats')).expect(200);
    expect(stats.body).toEqual({ active: all.filter((t) => t.status === 'TODO').length, today: today.length, doneThisWeek: 1 });
  });

  it('срок в прошлом: POST → 400; просроченную можно переименовать и выполнить, но не перенести в прошлое', async () => {
    await lev.post(url(levHome)).send({ title: 'Вчерашняя', dueDate: dayKey(-1) }).expect(400);

    const overdue = await prisma.task.create({
      data: { householdId: levHome, createdById: levId, title: 'Старая', dueDate: new Date(`${dayKey(-3)}T00:00:00Z`) },
    });
    const path = url(levHome, `/${overdue.id}`);
    // Форма присылает и старый срок — это не перенос
    await lev.patch(path).send({ title: 'Старая, переименована', dueDate: dayKey(-3) }).expect(200);
    await lev.patch(path).send({ status: 'DONE' }).expect(200);
    await lev.patch(path).send({ dueDate: dayKey(-1) }).expect(400);
    await lev.patch(path).send({ dueDate: '' }).expect(200); // убрать срок можно
  });

  it('исполнитель или предмет из чужого дома → 400', async () => {
    await lev.post(url(levHome)).send({ title: 'Чужой исполнитель', assigneeId: strangerId }).expect(400);
    const asset = await prisma.asset.create({ data: { householdId: strangerHome, createdById: strangerId, name: 'Чужой холодильник' } });
    await lev.post(url(levHome)).send({ title: 'Чужой предмет', assetId: asset.id }).expect(400);
  });

  it('чужой: дом → 403, задача через свой дом → 404', async () => {
    const id = await create('Только для Льва');
    await stranger.get(url(levHome)).expect(403);
    await stranger.patch(url(strangerHome, `/${id}`)).send({ status: 'DONE' }).expect(404);
    await stranger.delete(url(strangerHome, `/${id}`)).expect(404);
  });

  it('DELETE → 204, потом 404', async () => {
    const id = await create('Удалить меня');
    await lev.delete(url(levHome, `/${id}`)).expect(204);
    await lev.get(url(levHome, `/${id}`)).expect(404);
  });
});
