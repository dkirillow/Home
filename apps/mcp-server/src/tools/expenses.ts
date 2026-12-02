// 4. get_household_expenses — расходы за период; без периода — сводка текущего месяца
import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { expenseCategorySchema, toDateKey, type ExpenseDto, type ExpenseSummaryDto } from '@home/shared';

import type { ApiClient } from '../api-client.js';
import { addDays, compact, errorResult, safely } from './result.js';

// Первый и последний день месяца «ГГГГ-ММ»
function monthBounds(month: string) {
  const from = `${month}-01`;
  const next = new Date(`${from}T00:00:00Z`);
  next.setUTCMonth(next.getUTCMonth() + 1);
  return { from, to: addDays(next.toISOString().slice(0, 10), -1) };
}

export function registerExpensesTool(server: McpServer, api: ApiClient) {
  server.registerTool(
    'get_household_expenses',
    {
      title: 'Расходы',
      description:
        'Расходы дома за период. from и to — календарные даты ГГГГ-ММ-ДД по Москве, обе включительно. ' +
        'Без дат и категории — сводка текущего месяца: итог, разбивка по категориям, среднее за 3 месяца. ' +
        'С периодом или категорией — итог totalRub (считает по всем расходам) и список до 20 расходов. ' +
        'Суммы в рублях. Если пользователь не назвал период, а вопрос не про текущий месяц — сначала уточни. Ничего не меняет.',
      inputSchema: {
        from: z.iso.date().optional().describe('Начало периода, ГГГГ-ММ-ДД, включительно'),
        to: z.iso.date().optional().describe('Конец периода, ГГГГ-ММ-ДД, включительно'),
        category: expenseCategorySchema.optional().describe('Категория расходов'),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ from, to, category }) => {
      // Ошибку в аргументах ловим до запроса: «начало позже конца» модель исправит сама
      if (from && to && from > to) return errorResult('Не удалось получить расходы: начало периода позже окончания');

      return safely('получить расходы', async () => {
        const base = await api.householdPath();
        const month = toDateKey(new Date()).slice(0, 7); // текущий месяц по Москве

        // Ничего не указано → готовая сводка месяца из API
        if (!from && !to && !category) {
          return { month, summary: await api.get<ExpenseSummaryDto>(`${base}/expenses/summary`, { month }) };
        }

        // Только категория → за текущий месяц
        const period = !from && !to ? monthBounds(month) : { from, to };
        const rows = await api.get<ExpenseDto[]>(`${base}/expenses`, { ...period, category });

        return {
          from: period.from ?? null,
          to: period.to ?? null,
          totalRub: rows.reduce((sum, expense) => sum + expense.amount, 0), // по всем, до обрезки
          ...compact(
            rows.map((expense) => ({
              title: expense.title,
              amount: expense.amount,
              category: expense.category,
              date: expense.date,
            })),
          ),
        };
      });
    },
  );
}
