import { TIMEZONE, toDateKey } from '@home/shared';

// Месяцы считаем по календарю Москвы, а сервер (Railway) живёт в UTC.
// Пример: расход 1 декабря в 01:00 по Москве — это 30 ноября 22:00 UTC.
// По UTC он попал бы в ноябрь, по Москве он декабрьский — так и должно быть.

export type MonthRange = {
  from: Date; // включительно: 1-е число 00:00 по Москве
  to: Date; // НЕ включительно: 1-е число следующего месяца 00:00 по Москве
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

// Полночь 1-го числа месяца по Москве, выраженная в UTC.
function startOfMonth(year: number, month: number): Date {
  const utcMidnight = Date.UTC(year, month - 1, 1); // месяцы в Date.UTC с 0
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

// Границы месяца для запроса в БД: date >= from И date < to.
export function getMonthRange(month: string = currentMonth()): MonthRange {
  const [year, mon] = month.split('-').map(Number) as [number, number];
  const next = shiftMonth(month, 1).split('-').map(Number) as [number, number];
  return { from: startOfMonth(year, mon), to: startOfMonth(next[0], next[1]) };
}
