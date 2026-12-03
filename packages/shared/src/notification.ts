import { z } from 'zod';

// Push-напоминания о сроках платежей и задач (вкладка «Уведомления» в Настройках).

// За сколько дней до срока можно напоминать: 0 — в сам день срока
export const REMIND_DAYS = [0, 1, 3, 7, 14] as const;
export type RemindDay = (typeof REMIND_DAYS)[number];

export const REMIND_DAY_LABELS: Record<RemindDay, string> = {
  0: 'В день срока',
  1: 'За день',
  3: 'За 3 дня',
  7: 'За неделю',
  14: 'За 2 недели',
};

// Так же, как @default в schema.prisma: пока пользователь ничего не менял
export const DEFAULT_REMIND_DAYS: RemindDay[] = [0, 1];

// Во сколько приходят напоминания — по часовому поясу пользователя
export const NOTIFY_HOURS = [9, 17] as const;

// Часовой пояс IANA ('Europe/Belgrade'): Intl сам знает, существует ли такой
export function isValidTimezone(timezone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: timezone });
    return true;
  } catch {
    return false;
  }
}

const timezoneInput = z.string().trim().max(64).refine(isValidTimezone, 'Неизвестный часовой пояс');

const remindDayInput = z.number().int().refine((day): day is RemindDay => (REMIND_DAYS as readonly number[]).includes(day), {
  message: 'Недопустимый вариант напоминания',
});

// PATCH /notifications/settings. Повторы убираем, порядок — по возрастанию
export const updateNotificationSettingsSchema = z.object({
  remindDays: z
    .array(remindDayInput)
    .max(REMIND_DAYS.length)
    .transform((days) => [...new Set(days)].sort((a, b) => a - b))
    .optional(),
  timezone: timezoneInput.optional(),
});
export type UpdateNotificationSettingsInput = z.infer<typeof updateNotificationSettingsSchema>;

// POST /notifications/subscriptions — то, что вернул браузер в PushManager.subscribe(),
// плюс часовой пояс устройства: по нему считаем 9:00 и 17:00
export const createPushSubscriptionSchema = z.object({
  endpoint: z.url().max(2000),
  keys: z.object({
    p256dh: z.string().min(1).max(200),
    auth: z.string().min(1).max(100),
  }),
  timezone: timezoneInput,
});
export type CreatePushSubscriptionInput = z.infer<typeof createPushSubscriptionSchema>;

// DELETE /notifications/subscriptions — отписать это устройство
export const removePushSubscriptionSchema = z.object({
  endpoint: z.url().max(2000),
});
export type RemovePushSubscriptionInput = z.infer<typeof removePushSubscriptionSchema>;

export const notificationSettingsSchema = z.object({
  remindDays: z.array(z.number().int()),
  timezone: z.string(),
  // Публичный VAPID-ключ сервера для PushManager.subscribe(); null — push на сервере не настроен
  vapidPublicKey: z.string().nullable(),
});
export type NotificationSettingsDto = z.infer<typeof notificationSettingsSchema>;
