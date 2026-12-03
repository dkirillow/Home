import type { ConfigService } from '@nestjs/config';
import type { PrismaService } from '../../prisma/prisma.service.js';
import { PushService, vapidSubject } from './push.service.js';

// Конфиг из словаря — как ConfigService.get
const configOf = (values: Record<string, string>) =>
  ({ get: (key: string) => values[key], getOrThrow: (key: string) => values[key] }) as unknown as ConfigService;

const prisma = {} as PrismaService;

describe('vapidSubject', () => {
  it('прод: https-адрес сайта', () => {
    expect(vapidSubject(configOf({ WEB_ORIGIN: 'https://kaiross.site' }))).toBe('https://kaiross.site');
  });

  it('локально http://localhost не принимается web-push — запасной mailto:', () => {
    expect(vapidSubject(configOf({ WEB_ORIGIN: 'http://localhost:3000' }))).toMatch(/^mailto:/);
  });

  it('VAPID_SUBJECT важнее WEB_ORIGIN', () => {
    expect(vapidSubject(configOf({ VAPID_SUBJECT: 'mailto:a@b.c', WEB_ORIGIN: 'https://x.ru' }))).toBe('mailto:a@b.c');
  });
});

describe('PushService — API стартует при любых ключах', () => {
  it('ключей нет → push выключен', () => {
    expect(new PushService(prisma, configOf({ WEB_ORIGIN: 'http://localhost:3000' })).isEnabled).toBe(false);
  });

  it('битый ключ → не падает, push выключен', () => {
    const config = configOf({ WEB_ORIGIN: 'http://localhost:3000', VAPID_PUBLIC_KEY: 'bad', VAPID_PRIVATE_KEY: 'bad' });
    expect(new PushService(prisma, config).isEnabled).toBe(false);
  });
});
