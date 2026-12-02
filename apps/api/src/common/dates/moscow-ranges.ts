import { TIMEZONE, toDateKey } from '@home/shared';

// Общие границы периодов по календарю Москвы: расходы, дела, дашборд.
// Месяцы, дни и недели считаем по Москве, а сервер живёт в UTC.
// Пример: расход 1 декабря в 01:00 по Москве — это 30 ноября 22:00 UTC.
// По UTC он попал бы в ноябрь, по Москве он декабрьский — так и должно быть.

// Полуоткрытый интервал для запроса в БД: date >= from И date < to.
export type DateRange = {
  from: Date; // включительно: начало периода, 00:00 по Москве
  to: Date; // НЕ включительно: начало следующего периода, 00:00 по Москве
};

// Смещение часового пояса от UTC в миллисекундах на момент date: 'GMT+03:00' → 3 ч.
function timeZoneOffsetMs(date: Date): number {
  const name = new Intl.DateTimeFormat('en-US', { timeZone: TIMEZONE, timeZoneName: 'longOffset' })
    .formatToParts(date)
    .find((part) => part.type === 'timeZoneName')?.value;
  const match = /GMT([+-])(\d{2}):(\d{2})/.exec(name ?? '');
  if (!match) return 0; // 'GMT' без цифр = смещение 0
  const sign = match[1] === '-' ? -1 : 1;
  return sign * (Number(match[2]) * 60 + Number(match[3])) * 60_000;
}

// Полночь указанного дня по Москве, выраженная в UTC.
// Date.UTC сам переносит переполнение: (2026, 12, 32) → 1 января 2027.
function startOfDay(year: number, month: number, day: number): Date {
  const utcMidnight = Date.UTC(year, month - 1, day); // месяцы в Date.UTC с 0
  return new Date(utcMidnight - timeZoneOffsetMs(new Date(utcMidnight)));
}

// '2026-12' сдвинуть на delta месяцев: ('2026-01', -1) → '2025-12'.
export function shiftMonth(month: string, delta: number): string {
  const [year, mon] = month.split('-').map(Number) as [number, number];
  const date = new Date(Date.UTC(year, mon - 1 + delta, 1)); // Date сам переносит год
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

// Текущий месяц по Москве: '2026-12'.
export function currentMonth(now: Date = new Date()): string {
  return toDateKey(now).slice(0, 7);
}

// Границы месяца по Москве: '2026-12' → [01.12 00:00 МСК, 01.01 00:00 МСК).
export function getMonthRange(month: string = currentMonth()): DateRange {
  const [year, mon] = month.split('-').map(Number) as [number, number];
  return { from: startOfDay(year, mon, 1), to: startOfDay(year, mon + 1, 1) };
}

// Календарный день по Москве, в который попадает date: [00:00 МСК, 00:00 МСК следующего дня).
// Для фильтров ?from&to: «по 31.12» должно включать весь день 31.12, а не только его начало.
export function getDayRange(date: Date): DateRange {
  const [year, mon, day] = toDateKey(date).split('-').map(Number) as [number, number, number];
  return { from: startOfDay(year, mon, day), to: startOfDay(year, mon, day + 1) };
}

// Неделя по Москве, в которую попадает date: [понедельник 00:00 МСК, следующий понедельник 00:00 МСК).
// Для «выполнено за неделю» в статистике дел.
export function getWeekRange(date: Date): DateRange {
  const [year, mon, day] = toDateKey(date).split('-').map(Number) as [number, number, number];
  // getUTCDay: 0 — воскресенье, 1 — понедельник… Сколько дней назад был понедельник:
  // пн → 0, вт → 1, …, вс → 6
  const daysSinceMonday = (new Date(Date.UTC(year, mon - 1, day)).getUTCDay() + 6) % 7;
  return { from: startOfDay(year, mon, day - daysSinceMonday), to: startOfDay(year, mon, day - daysSinceMonday + 7) };
}
