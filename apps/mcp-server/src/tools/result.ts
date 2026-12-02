// Тут находятся общие помощники инструментов: формат ответа MCP, обработка ошибок, обрезка списков
import { ApiError } from '../api-client.js';

// Данные → ответ MCP. JSON текстом: так его читает любая модель
export function textResult(data: unknown) {
  return { content: [{ type: 'text' as const, text: JSON.stringify(data, null, 2) }] };
}

// Ошибка → ответ MCP с isError: true. Модель честно скажет «данных нет», а не придумает
export function errorResult(message: string) {
  return { isError: true, content: [{ type: 'text' as const, text: message }] };
}

// Методичка: до 20 записей — меньше токенов и меньше шансов запутать модель.
// total считаем по полному списку, чтобы модель знала, что показано не всё
export function compact<T>(rows: T[]) {
  return { items: rows.slice(0, 20), total: rows.length, truncated: rows.length > 20 };
}

// Обёртка для каждого инструмента: инструмент не падает, а возвращает isError.
// action — что не получилось, по-русски: «получить платежи» → «Не удалось получить платежи: 401»
export async function safely(action: string, work: () => Promise<unknown>) {
  try {
    return textResult(await work());
  } catch (error) {
    if (error instanceof ApiError) {
      // 4xx — понятная причина от API (нет доступа, неверное поле), её полезно показать модели.
      // 5xx — внутренние детали сервера модели не нужны
      const reason = error.status < 500 ? `: ${error.status} ${error.message}` : `: ${error.status}`;
      return errorResult(`Не удалось ${action}${reason}`);
    }
    return errorResult(`Не удалось ${action}: API недоступен`);
  }
}

// Прибавить календарные дни к «ГГГГ-ММ-ДД»
export function addDays(date: string, days: number): string {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}
