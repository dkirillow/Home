// Все «сегодня», «просрочено», «через N дней» считаем по календарю Москвы,
// а не по часовому поясу сервера (Railway живёт в UTC).
export const TIMEZONE = 'Europe/Moscow';

const DAY_MS = 24 * 60 * 60 * 1000;

const dateKeyFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

// Календарный день в Москве: '2026-12-01'. 2026-11-30T21:30Z → '2026-12-01'.
export function toDateKey(date: Date | string): string {
  return dateKeyFormat.format(new Date(date));
}

// Сколько календарных дней от now до date: 0 — сегодня, 1 — завтра, -1 — вчера.
export function daysUntil(date: Date | string, now: Date = new Date()): number {
  return Math.round((Date.parse(toDateKey(date)) - Date.parse(toDateKey(now))) / DAY_MS);
}

// Проверяем связь между датой покупки и окончанием гарантии.
// undefined и null означают, что одна из дат не заполнена — сравнивать нечего.
export function warrantyDateError(
  purchaseDate: Date | string | null | undefined,
  warrantyUntil: Date | string | null | undefined,
): string | undefined {
  if ( !purchaseDate || !warrantyUntil) { return undefined}

  // Сравниваем календарные дни по Москве, а не точное время.
  if ( toDateKey(warrantyUntil) < toDateKey(purchaseDate) ) {return "Гарантия не может закончиться раньше даты покупки"}

  return undefined;
}

// Дата покупки относится к истории имущества,
// поэтому она не может быть позже сегодняшнего дня по Москве.
export function purchaseDateError(
  purchaseDate: Date | string | null | undefined,
  now: Date = new Date(),
): string | undefined {
  // Дата покупки необязательна.
  if (!purchaseDate) {
    return undefined;
  }

  if (toDateKey(purchaseDate) > toDateKey(now)) {
    return 'Дата покупки не может быть в будущем';
  }

  return undefined;
}
