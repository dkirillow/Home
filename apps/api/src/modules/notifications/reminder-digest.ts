// Чистые функции напоминаний: «который час у пользователя» и «что ему напомнить».
// Без базы и без сети — поэтому их легко проверить unit-тестами (reminder-digest.spec.ts)
import { NOTIFY_HOURS } from '@home/shared';

const DAY_MS = 24 * 60 * 60 * 1000;

// Календарный день и час в часовом поясе пользователя: 2026-12-03T06:10Z в Europe/Moscow → '2026-12-03', 9
export function localTime(now: Date, timezone: string): { dateKey: string; hour: number } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  return { dateKey: `${get('year')}-${get('month')}-${get('day')}`, hour: Number(get('hour')) };
}

// Слот рассылки: '2026-12-03 09'. null — сейчас у пользователя не 9:00–9:59 и не 17:00–17:59
export function currentSlot(now: Date, timezone: string): { slot: string; dateKey: string } | null {
  const { dateKey, hour } = localTime(now, timezone);
  if (!(NOTIFY_HOURS as readonly number[]).includes(hour)) return null;
  return { slot: `${dateKey} ${String(hour).padStart(2, '0')}`, dateKey };
}

// Сколько дней от from до to ('ГГГГ-ММ-ДД'): '2026-12-03' → '2026-12-04' = 1
export function daysBetween(fromKey: string, toKey: string): number {
  return Math.round((Date.parse(toKey) - Date.parse(fromKey)) / DAY_MS);
}

// Что может попасть в напоминание: платёж (с суммой) или задача
export type ReminderItem = {
  kind: 'payment' | 'task';
  title: string;
  amount?: number;
  dueKey: string; // срок, 'ГГГГ-ММ-ДД'
};

export type PushPayload = { title: string; body: string; url: string };

const WHEN_LABELS: Record<number, string> = {
  0: 'Сегодня',
  1: 'Завтра',
  3: 'Через 3 дня',
  7: 'Через неделю',
  14: 'Через 2 недели',
};

const rub = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 0 });

// Больше строк уведомление всё равно обрежет
const MAX_LINES = 4;

// Одно уведомление на рассылку: сроки, до которых осталось ровно столько дней,
// сколько пользователь выбрал в настройках. Нечего напомнить → null, push не отправляем
export function buildDigest(items: ReminderItem[], todayKey: string, remindDays: number[]): PushPayload | null {
  // Группы «Сегодня», «Завтра»… по возрастанию дней
  const groups = [...remindDays]
    .sort((a, b) => a - b)
    .map((days) => ({
      days,
      items: items.filter((item) => daysBetween(todayKey, item.dueKey) === days),
    }))
    .filter((group) => group.items.length > 0);

  const matched = groups.flatMap((group) => group.items);
  if (matched.length === 0) return null;

  const lines = groups.map((group) => {
    const titles = group.items.map((item) =>
      item.amount === undefined ? item.title : `${item.title} — ${rub.format(item.amount)}`,
    );
    return `${WHEN_LABELS[group.days] ?? `Через ${group.days} дн.`}: ${titles.join(', ')}`;
  });
  const body =
    lines.length > MAX_LINES
      ? [...lines.slice(0, MAX_LINES), `…и ещё ${lines.length - MAX_LINES}`].join('\n')
      : lines.join('\n');

  // Клик по уведомлению ведёт в нужный раздел: только платежи → «Финансы», только задачи → «Дела»
  const kinds = new Set(matched.map((item) => item.kind));
  const url = kinds.size > 1 ? '/' : kinds.has('payment') ? '/finances' : '/tasks';

  return { title: `Home: ${matched.length === 1 ? 'напоминание' : `напоминаний — ${matched.length}`}`, body, url };
}
