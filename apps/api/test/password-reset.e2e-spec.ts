import { type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';

import { AppModule } from '../src/app.module.js';
import { MailService } from '../src/modules/auth/mail.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { setupApp } from '../src/setup-app.js';

describe('Password reset API (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let householdId: string | undefined;

  const email = `reset-${Date.now()}@example.com`;
  const oldPassword = 'old-password';
  const newPassword = 'new-password';
  const sendPasswordReset = vi.fn().mockResolvedValue(undefined);

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(MailService)
      .useValue({ sendPasswordReset })
      .compile();

    app = moduleRef.createNestApplication();
    setupApp(app);
    await app.init();

    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await prisma.user.deleteMany({
      where: { email },
    });

    if (householdId) {
      await prisma.household.deleteMany({
        where: { id: householdId },
      });
    }

    await app.close();
  });

  it('восстанавливает пароль и отзывает старую сессию', async () => {
    const agent = request.agent(
      app.getHttpServer(),
    );

    const registration = await agent
      .post('/api/auth/register')
      .send({
        email,
        password: oldPassword,
        name: 'Проверка сброса',
      })
      .expect(201);

    householdId =
      registration.body.households[0].id;

    await agent
      .get('/api/auth/me')
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/auth/forgot-password')
      .send({ email })
      .expect(202);

    const token =
      sendPasswordReset.mock.calls.at(-1)?.[1] as string;

    expect(token).toMatch(
      /^[A-Za-z0-9_-]{43}$/,
    );

    await request(app.getHttpServer())
      .post('/api/auth/reset-password')
      .send({
        token,
        password: newPassword,
      })
      .expect(204);

    // Cookie содержит прежнюю tokenVersion и больше не даёт доступ.
    await agent
      .get('/api/auth/me')
      .expect(401);

    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({
        email,
        password: oldPassword,
      })
      .expect(401);

    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({
        email,
        password: newPassword,
      })
      .expect(200);

    // Повторное применение той же ссылки запрещено.
    await request(app.getHttpServer())
      .post('/api/auth/reset-password')
      .send({
        token,
        password: 'another-password',
      })
      .expect(400);
  });

  it('не раскрывает существование email', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/forgot-password')
      .send({
        email: `unknown-${Date.now()}@example.com`,
      })
      .expect(202);
  });

  it('отклоняет неправильный формат данных', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/forgot-password')
      .send({ email: 'not-an-email' })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/auth/reset-password')
      .send({
        token: 'too-short',
        password: '123',
      })
      .expect(400);
  });
});
