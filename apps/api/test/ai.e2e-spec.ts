//Тут проверяем доступ к AI и лимит без вызовов модели
import type {
  INestApplication,
} from '@nestjs/common';

import { Test } from '@nestjs/testing';
import type { Response } from 'express';
import request from 'supertest';
import type { App } from 'supertest/types.js';

import { AppModule } from '../src/app.module.js';
import { AiService } from '../src/modules/ai/ai.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { setupApp } from '../src/setup-app.js';

describe('AI access and rate limit (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  const stamp = Date.now();

  const emails = [
    `ai-first-${stamp}@example.com`,
    `ai-second-${stamp}@example.com`,
  ];

  const householdIds: string[] = [];

  let first: ReturnType<typeof request.agent>;
  let second: ReturnType<typeof request.agent>;
  let firstHome: string;
  let secondHome: string;

  //Вместо генерации возвращаем простой успешный ответ
  const chat = vi.fn(() => ({
    pipeUIMessageStreamToResponse:
      (response: Response) => {
        response.status(200).end('test');
        return Promise.resolve();
      },
  }));

  const url = (householdId: string) =>
    `/api/households/${householdId}/ai/chat`;

  beforeAll(async () => {
    const moduleRef =
      await Test.createTestingModule({
        imports: [AppModule],
      })
        .overrideProvider(AiService)
        .useValue({ chat })
        .compile();

    app = moduleRef.createNestApplication();
    setupApp(app);
    await app.init();

    prisma = app.get(PrismaService);

    first = request.agent(app.getHttpServer());
    second = request.agent(app.getHttpServer());

    //Создаём отдельные аккаунты только для этого теста
    for (const [index, agent] of [first, second].entries()) {
      const response = await agent
        .post('/api/auth/register')
        .send({
          email: emails[index],
          password: 'test12345',
          name: 'AI test',
        })
        .expect(201);

      householdIds.push(
        response.body.households[0].id,
      );
    }

    firstHome = householdIds[0]!;
    secondHome = householdIds[1]!;
  });

  afterAll(async () => {
    //Удаляем только данные созданных тестовых аккаунтов
    if (prisma) {
      await prisma.household.deleteMany({
        where: {
          id: { in: householdIds },
        },
      });

      await prisma.user.deleteMany({
        where: {
          email: { in: emails },
        },
      });
    }

    await app?.close();
  });

  it('без cookie возвращает 401 до вызова AI', async () => {
    chat.mockClear();

    await request(app.getHttpServer())
      .post(url(firstHome))
      .send({})
      .expect(401);

    expect(chat).not.toHaveBeenCalled();
  });

  it('чужой дом возвращает 403 до вызова AI', async () => {
    chat.mockClear();

    await first
      .post(url(secondHome))
      .send({})
      .expect(403);

    expect(chat).not.toHaveBeenCalled();
  });

  it('блокирует 11-й запрос, а другой пользователь имеет отдельный лимит', async () => {
    chat.mockClear();

    for (let index = 0; index < 10; index++) {
      await first
        .post(url(firstHome))
        .send({})
        .expect(200);
    }

    const blocked = await first
      .post(url(firstHome))
      .send({})
      .expect(429);

    expect(blocked.body).toMatchObject({
      statusCode: 429,
      code: 'RATE_LIMITED',
    });

    //Отклонённый запрос до AI-сервиса не дошёл
    expect(chat).toHaveBeenCalledTimes(10);

    //Тот же IP, но другой пользователь — независимый счётчик
    await second
      .post(url(secondHome))
      .send({})
      .expect(200);

    expect(chat).toHaveBeenCalledTimes(11);
  });
});