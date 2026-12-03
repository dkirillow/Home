// 4. get_household_payments — сколько оплатили за месяц и по категориям.
// Заменил get_household_expenses: с 03.12 Home учитывает только платежи (расходы в интерфейсе скрыты)
import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { expenseCategorySchema, toDateKey, type PaymentDto, type PaymentSummaryDto } from '@home/shared';

import type { ApiClient } from '../api-client.js';
import { compact, safely } from './result.js';

export function registerPaymentSummaryTool(server: McpServer, api: ApiClient) {
  server.registerTool(
    'get_household_payments',
    {
      title: 'Оплаченные платежи',
      description:
        'Сколько дом оплатил за месяц: итог и разбивка по категориям. Считаются только оплаченные платежи, ' +
        'месяц — по дню оплаты (по Москве). Без month — текущий месяц. С category — ещё и список оплаченных платежей этой категории. ' +
        // Синонимы — как в описании этого инструмента и в промпте встроенного чата (apps/api/src/modules/ai)
        'Используй для любых вопросов о прошедших тратах: «сколько потратили», «какие были траты», «расходы за месяц», ' +
        '«сколько заплатили», «сколько оплатили» — в Home это одно и то же. ' +
        'Суммы в рублях. Неоплаченные платежи — в get_upcoming_payments. Ничего не меняет.',
      inputSchema: {
        month: z
          .string()
          .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
          .optional()
          .describe('Месяц ГГГГ-ММ, например 2026-11. Не указан — текущий'),
        category: expenseCategorySchema.optional().describe('Категория платежа'),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    ({ month, category }) =>
      safely('получить оплаченные платежи', async () => {
        const base = await api.householdPath();
        // Итог и категории считает API — одна цифра с главной и разделом «Финансы»
        const summary = await api.get<PaymentSummaryDto>(`${base}/payments/summary`, { month });
        if (!category) return summary;

        // Список конкретных оплат категории за тот же месяц
        const paid = await api.get<PaymentDto[]>(`${base}/payments`, { status: 'PAID' });
        const rows = paid.filter(
          (payment) =>
            payment.category === category &&
            payment.paidAt !== null &&
            toDateKey(payment.paidAt).slice(0, 7) === summary.month,
        );

        return {
          month: summary.month,
          category,
          totalRub: summary.byCategory.find((item) => item.category === category)?.total ?? 0,
          ...compact(rows.map((payment) => ({ title: payment.title, amount: payment.amount, paidAt: payment.paidAt }))),
        };
      }),
  );
}
