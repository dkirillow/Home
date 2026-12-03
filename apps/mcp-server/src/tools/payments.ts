// 5. get_upcoming_payments — неоплаченные платежи на ближайшие N дней
import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { toDateKey, type PaymentDto } from '@home/shared';

import type { ApiClient } from '../api-client.js';
import { addDays, compact, safely } from './result.js';

export function registerPaymentsTool(server: McpServer, api: ApiClient) {
  server.registerTool(
    'get_upcoming_payments',
    {
      title: 'Ближайшие платежи',
      description:
        'Неоплаченные платежи (коммуналка, интернет, кредит…) со сроком в ближайшие N календарных дней, включая сегодня. ' +
        'По умолчанию 7 дней. Просроченные платежи сюда не входят. Суммы в рублях. ' +
        'Вызывай для вопросов о будущих тратах: «что надо оплатить», «какие счета впереди», «за что платить на этой неделе», ' +
        '«какие платежи скоро». Ничего не оплачивает и не меняет.',
      inputSchema: {
        days: z.number().int().min(1).max(90).default(7).describe('Сколько дней вперёд смотреть, от 1 до 90'),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    ({ days }) =>
      safely('получить платежи', async () => {
        const today = toDateKey(new Date()); // по календарю Москвы
        const end = addDays(today, days); // не включительно

        const pending = await api.get<PaymentDto[]>(`${await api.householdPath()}/payments`, { status: 'PENDING' });

        // Даты «ГГГГ-ММ-ДД» сравниваются как строки в календарном порядке
        const upcoming = pending.filter((payment) => {
          const day = toDateKey(payment.dueDate);
          return day >= today && day < end;
        });

        return {
          from: today,
          toExclusive: end,
          ...compact(
            upcoming.map((payment) => ({
              title: payment.title,
              amount: payment.amount,
              dueDate: payment.dueDate,
              status: payment.status,
            })),
          ),
        };
      }),
  );
}
