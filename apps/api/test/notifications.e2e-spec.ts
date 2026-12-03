import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { PushService } from '../src/modules/notifications/push.service.js';
import { RemindersService } from '../src/modules/notifications/reminders.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { setupApp } from '../src/setup-app.js';

// e2e нужен запущенный Postgres: docker compose up -d db.
// Настоящие push-сервисы (Apple, Google) не трогаем: PushService подменён фейком
describe('Notifications API (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let reminders: RemindersService;
  let lev: ReturnType<typeof request.agent>;
  let levId: string;
  let levHome: string;

  const push = { isEnabled: true, publicKey: 'test-public-key', sendToUser: vi.fn().mockResolvedValue(1) };

  const stamp = Date.now();
  const email = `notify-lev-${stamp}@example.com`;
  const endpoint = `https://push.example.com/send/${stamp}`;
  const url = (path: string) => `/api/notifications/${path}`;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PushService)
      .useValue(push)
      .compile();
    app = moduleRef.createNestApplication();
    setupApp(app);
    await app.init();
    prisma = app.get(PrismaService);
    reminders = app.get(RemindersService);

    lev = request.agent(app.getHttpServer());
    const res = await lev.post('/api/auth/register').send({ email, password: 'test12345', name: 'Тест' }).expect(201);
    levHome = res.body.households[0].id as string;
    levId = (await prisma.user.findUniqueOrThrow({ where: { email } })).id;
  });

  afterAll(async () => {
    await prisma.household.deleteMany({ where: { id: levHome } });
    await prisma.user.deleteMany({ where: { email } });
    await app.close();
  });

  it('без входа → 401', async () => {
    await request(app.getHttpServer()).get(url('settings')).expect(401);
  });

  it('GET settings: по умолчанию «в день срока» и «за день», есть публичный ключ', async () => {
    const res = await lev.get(url('settings')).expect(200);
    expect(res.body).toEqual({ remindDays: [0, 1], timezone: 'Europe/Moscow', vapidPublicKey: 'test-public-key' });
  });

  it('PATCH settings: повторы убираются, порядок по возрастанию; чужой вариант → 400', async () => {
    const res = await lev.patch(url('settings')).send({ remindDays: [7, 0, 0] }).expect(200);
    expect(res.body.remindDays).toEqual([0, 7]);
    await lev.patch(url('settings')).send({ remindDays: [5] }).expect(400);
  });

  it('POST subscriptions: сохраняет устройство и часовой пояс; неизвестный пояс → 400', async () => {
    const body = { endpoint, keys: { p256dh: 'p', auth: 'a' }, timezone: 'Europe/Belgrade' };
    await lev.post(url('subscriptions')).send({ ...body, timezone: 'Mars/Olympus' }).expect(400);
    const res = await lev.post(url('subscriptions')).send(body).expect(201);
    expect(res.body.timezone).toBe('Europe/Belgrade');
    // Повторная подписка того же браузера не создаёт дубль
    await lev.post(url('subscriptions')).send(body).expect(201);
    expect(await prisma.pushSubscription.count({ where: { userId: levId } })).toBe(1);
  });

  it('рассылка: в 17:00 по Белграду — платёж «в день срока», в тот же слот второй раз не шлём', async () => {
    await lev
      .post(`/api/households/${levHome}/payments`)
      .send({ title: 'Интернет', amount: 990, dueDate: '2027-01-15' })
      .expect(201);
    push.sendToUser.mockClear();

    // 16:30 UTC = 17:30 в Белграде (зимой UTC+1)
    const at = new Date('2027-01-15T16:30:00Z');
    await reminders.sendDue(at);
    const calls = push.sendToUser.mock.calls.filter(([userId]) => userId === levId);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.[1]).toMatchObject({ url: '/finances' });
    expect(calls[0]?.[1].body).toMatch(/^Сегодня: Интернет/);

    push.sendToUser.mockClear();
    await reminders.sendDue(new Date('2027-01-15T16:50:00Z'));
    expect(push.sendToUser.mock.calls.filter(([userId]) => userId === levId)).toHaveLength(0);
  });

  it('в 9:00 по Москве для белградского пользователя — не время', async () => {
    push.sendToUser.mockClear();
    await reminders.sendDue(new Date('2027-01-16T06:10:00Z')); // 07:10 в Белграде
    expect(push.sendToUser.mock.calls.filter(([userId]) => userId === levId)).toHaveLength(0);
  });

  it('тест → 200; после отписки устройства тест → 400', async () => {
    await lev.post(url('test')).expect(200);
    await lev.delete(url('subscriptions')).send({ endpoint }).expect(204);
    await lev.post(url('test')).expect(400);
  });
});
