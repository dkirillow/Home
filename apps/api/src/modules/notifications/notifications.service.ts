import { BadRequestException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import {
  DEFAULT_REMIND_DAYS,
  type CreatePushSubscriptionInput,
  type NotificationSettingsDto,
  type UpdateNotificationSettingsInput,
} from '@home/shared';
import { PrismaService } from '../../prisma/prisma.service.js';
import { PushService } from './push.service.js';

// Настройки напоминаний и подписки устройств текущего пользователя
@Injectable()
export class NotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly push: PushService,
  ) {}

  // Строки настроек ещё нет — отдаём значения по умолчанию, в базу не пишем
  async getSettings(userId: string): Promise<NotificationSettingsDto> {
    const settings = await this.prisma.notificationSettings.findUnique({ where: { userId } });
    return {
      remindDays: settings?.remindDays ?? [...DEFAULT_REMIND_DAYS],
      timezone: settings?.timezone ?? 'Europe/Moscow',
      vapidPublicKey: this.push.publicKey,
    };
  }

  // upsert: первая правка создаёт строку, следующие — обновляют
  async updateSettings(userId: string, input: UpdateNotificationSettingsInput): Promise<NotificationSettingsDto> {
    await this.prisma.notificationSettings.upsert({
      where: { userId },
      create: { userId, ...input },
      update: input,
    });
    return this.getSettings(userId);
  }

  // Устройство включило уведомления. endpoint уникален: если на этом браузере раньше
  // был другой аккаунт, подписка переходит к текущему пользователю.
  // Заодно запоминаем часовой пояс устройства — по нему 9:00 и 17:00
  async subscribe(userId: string, input: CreatePushSubscriptionInput): Promise<NotificationSettingsDto> {
    if (!this.push.isEnabled) {
      throw new ServiceUnavailableException('Push-уведомления на сервере не настроены');
    }
    const keys = { p256dh: input.keys.p256dh, auth: input.keys.auth };

    await this.prisma.$transaction([
      this.prisma.pushSubscription.upsert({
        where: { endpoint: input.endpoint },
        create: { userId, endpoint: input.endpoint, ...keys },
        update: { userId, ...keys },
      }),
      this.prisma.notificationSettings.upsert({
        where: { userId },
        create: { userId, timezone: input.timezone },
        update: { timezone: input.timezone },
      }),
    ]);
    return this.getSettings(userId);
  }

  // Удаляем только свою подписку: чужой endpoint ничего не удалит
  async unsubscribe(userId: string, endpoint: string): Promise<void> {
    await this.prisma.pushSubscription.deleteMany({ where: { userId, endpoint } });
  }

  // Кнопка «Проверить»: тестовое уведомление на все устройства пользователя
  async sendTest(userId: string): Promise<{ sent: number }> {
    if (!this.push.isEnabled) {
      throw new ServiceUnavailableException('Push-уведомления на сервере не настроены');
    }
    const count = await this.prisma.pushSubscription.count({ where: { userId } });
    if (count === 0) {
      throw new BadRequestException('Сначала включите уведомления на этом устройстве');
    }

    const sent = await this.push.sendToUser(userId, {
      title: 'Home',
      body: 'Уведомления работают. Напоминания о сроках придут в 9:00 и 17:00.',
      url: '/settings',
    });
    return { sent };
  }
}
