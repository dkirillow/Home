// 1. get_household_overview — то же, что главная: счётчики разделов и ближайшие события
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { DashboardDto } from '@home/shared';

import type { ApiClient } from '../api-client.js';
import { safely } from './result.js';

export function registerOverviewTool(server: McpServer, api: ApiClient) {
  server.registerTool(
    'get_household_overview',
    {
      title: 'Сводка по дому',
      description:
        'Сводка текущего дома: сколько предметов и истекающих гарантий, расходы за текущий месяц, ' +
        'неоплаченные платежи, число документов, активные задачи и задачи на сегодня, ' +
        'плюс до 5 ближайших событий на 14 дней (платежи, задачи, гарантии, обслуживание). ' +
        'Вызывай для общих вопросов «что у нас по дому», «что скоро». Ничего не меняет.',
      inputSchema: {},
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    () =>
      safely('получить сводку по дому', async () => {
        // Цифры считает API (DashboardService) — сервер их только передаёт
        return api.get<DashboardDto>(`${await api.householdPath()}/dashboard`);
      }),
  );
}
