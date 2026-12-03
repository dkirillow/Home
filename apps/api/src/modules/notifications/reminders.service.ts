import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { toDateKey } from '@home/shared';
import { PrismaService } from '../../prisma/prisma.service.js';
import { PushService } from './push.service.js';
import { buildDigest, currentSlot, type ReminderItem } from './reminder-digest.js';

const DAY_MS = 24 * 60 * 60 * 1000;
// Самый дальний вариант напоминания — «за 2 недели»
const MAX_REMIND_DAYS = 14;

// Планировщик напоминаний. Каждые 5 минут смотрит, у кого из пользователей сейчас 9 или 17 часов
// по их часовому поясу, и шлёт им одно уведомление со сроками платежей и задач.
// lastSentSlot гарантирует: в один слот — максимум одно уведомление
@Injectable()
export class RemindersService {
  private readonly logger = new Logger(RemindersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly push: PushService,
  ) {}

  @Cron(CronExpression.EVERY_5_MINUTES)
  async tick(): Promise<void> {
    if (!this.push.isEnabled) return;
    try {
      await this.sendDue(new Date());
    } catch (error) {
      // Ошибка в одном запуске не должна останавливать следующий
      this.logger.error(error instanceof Error ? error.message : String(error));
    }
  }

  // now — параметр, а не new Date() внутри: так метод можно проверить на любом времени
  async sendDue(now: Date): Promise<number> {
    // Только те, у кого есть хотя бы одно устройство с подпиской
    const users = await this.prisma.notificationSettings.findMany({
      where: { user: { pushSubscriptions: { some: {} } } },
    });

    let sent = 0;
    for (const settings of users) {
      const slot = currentSlot(now, settings.timezone);
      if (!slot || settings.lastSentSlot === slot.slot) continue;

      // «Занимаем» слот атомарно: если параллельно работает второй экземпляр API,
      // обновит строку только один из них — второй получит count 0 и пропустит
      const claimed = await this.prisma.notificationSettings.updateMany({
        where: { userId: settings.userId, OR: [{ lastSentSlot: null }, { lastSentSlot: { not: slot.slot } }] },
        data: { lastSentSlot: slot.slot },
      });
      if (claimed.count === 0) continue;

      const items = await this.collectItems(settings.userId, slot.dateKey);
      const digest = buildDigest(items, slot.dateKey, settings.remindDays);
      if (digest && (await this.push.sendToUser(settings.userId, digest)) > 0) sent += 1;
    }
    return sent;
  }

  // Неоплаченные платежи и невыполненные задачи всех домов пользователя на ближайшие 14 дней.
  // Задачи — только «мои» и «семейные» (без исполнителя): чужие дела не напоминаем
  private async collectItems(userId: string, todayKey: string): Promise<ReminderItem[]> {
    const memberships = await this.prisma.membership.findMany({ where: { userId }, select: { householdId: true } });
    const householdIds = memberships.map((membership) => membership.householdId);

    // Сроки хранятся как полночь UTC календарного дня — берём с запасом в сутки и фильтруем по дням в buildDigest
    const from = new Date(Date.parse(todayKey) - DAY_MS);
    const to = new Date(Date.parse(todayKey) + (MAX_REMIND_DAYS + 2) * DAY_MS);

    const [payments, tasks] = await Promise.all([
      this.prisma.payment.findMany({
        where: { householdId: { in: householdIds }, status: 'PENDING', dueDate: { gte: from, lt: to } },
        orderBy: { dueDate: 'asc' },
      }),
      this.prisma.task.findMany({
        where: {
          householdId: { in: householdIds },
          status: 'TODO',
          dueDate: { gte: from, lt: to },
          OR: [{ assigneeId: null }, { assigneeId: userId }],
        },
        orderBy: { dueDate: 'asc' },
      }),
    ]);

    return [
      ...payments.map((payment) => ({
        kind: 'payment' as const,
        title: payment.title,
        amount: payment.amount,
        dueKey: toDateKey(payment.dueDate),
      })),
      ...tasks.map((task) => ({ kind: 'task' as const, title: task.title, dueKey: toDateKey(task.dueDate!) })),
    ];
  }
}
