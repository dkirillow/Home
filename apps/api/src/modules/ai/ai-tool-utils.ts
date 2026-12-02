//Тут находятся общие операции для AI-инструментов
import { toDateKey } from '@home/shared'; //Календарная дата по Москве из shared

//Получаем сегодняшний день дома в формате YYYY-MM-DD
export function moscowDate(now: Date = new Date()): string {
  return toDateKey(now);
}

//Прибавляем календарные дни к строке YYYY-MM-DD
export function addDays(date: string, days: number): string {
  const value = new Date(`${date}T00:00:00Z`);

  value.setUTCDate(value.getUTCDate() + days);

  return value.toISOString().slice(0, 10);
}

//Ограничиваем объём списка, который отправляем модели
export function compact<T>(rows: T[]) {
  return {
    items: rows.slice(0, 20),
    total: rows.length,
    truncated: rows.length > 20,
  };
}

//Не передаём модели внутренние сообщения ошибок сервисов
export async function safely<T>(work: () => Promise<T>) {
  try {
    return await work();
  } catch {
    return {error:'Не удалось получить данные. Попробуйте позже.'};
  }
}