import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { sendNotification, setVapidDetails, WebPushError } from 'web-push';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { PushPayload } from './reminder-digest.js';

// subject — контакт для push-сервисов на случай проблем с нашими рассылками.
// web-push принимает только https: или mailto:. Локально WEB_ORIGIN = http://localhost — берём запасной адрес
export function vapidSubject(config: Pick<ConfigService, 'get'>): string {
  const explicit = config.get<string>('VAPID_SUBJECT');
  if (explicit) return explicit;
  const origin = config.get<string>('WEB_ORIGIN') ?? '';
  return origin.startsWith('https://') ? origin : 'mailto:noreply@home.app';
}

// Отправка Web Push через библиотеку web-push. Сам текст шифруется ключами браузера,
// а доставляет его push-сервис браузера (Apple, Google, Mozilla) по endpoint подписки.
@Injectable()
export class PushService {
  private readonly logger = new Logger(PushService.name);
  // Публичный ключ отдаём браузеру; null — ключи не заданы, push выключен
  readonly publicKey: string | null;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService,
  ) {
    const publicKey = config.get<string>('VAPID_PUBLIC_KEY') ?? '';
    const privateKey = config.get<string>('VAPID_PRIVATE_KEY') ?? '';
    this.publicKey = null;

    if (!publicKey || !privateKey) {
      this.logger.warn('VAPID_PUBLIC_KEY/VAPID_PRIVATE_KEY не заданы — push-уведомления выключены');
      return;
    }

    try {
      setVapidDetails(vapidSubject(config), publicKey, privateKey);
      this.publicKey = publicKey;
    } catch (error) {
      // Битый ключ не должен ронять весь API: выключаем только push
      this.logger.error(`VAPID-настройки неверны, push выключен: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  get isEnabled(): boolean {
    return this.publicKey !== null;
  }

  // Шлём на все устройства пользователя. Возвращаем, на сколько устройств доставили.
  // 404/410 от push-сервиса = подписка больше не существует (разрешение отозвали) — удаляем её
  async sendToUser(userId: string, payload: PushPayload): Promise<number> {
    if (!this.isEnabled) return 0;

    const subscriptions = await this.prisma.pushSubscription.findMany({ where: { userId } });
    const body = JSON.stringify(payload);

    const results = await Promise.all(
      subscriptions.map(async (subscription) => {
        try {
          await sendNotification(
            { endpoint: subscription.endpoint, keys: { p256dh: subscription.p256dh, auth: subscription.auth } },
            body,
            { TTL: 60 * 60 * 6 }, // устройство офлайн дольше 6 часов — напоминание уже неактуально
          );
          return true;
        } catch (error) {
          if (error instanceof WebPushError && (error.statusCode === 404 || error.statusCode === 410)) {
            await this.prisma.pushSubscription.deleteMany({ where: { id: subscription.id } });
          } else {
            // Остальные ошибки не роняют рассылку другим пользователям — только в лог
            this.logger.warn(`Push не доставлен: ${error instanceof Error ? error.message : String(error)}`);
          }
          return false;
        }
      }),
    );

    return results.filter(Boolean).length;
  }
}
