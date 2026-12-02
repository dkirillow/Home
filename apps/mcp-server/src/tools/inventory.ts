// 2. search_home_inventory — поиск имущества дома с гарантиями и датами обслуживания
import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { assetCategorySchema, warrantyStatusSchema, type AssetDto } from '@home/shared';

import type { ApiClient } from '../api-client.js';
import { compact, safely } from './result.js';

export function registerInventoryTool(server: McpServer, api: ApiClient) {
  server.registerTool(
    'search_home_inventory',
    {
      title: 'Поиск имущества',
      description:
        'Ищет предметы дома (техника, мебель, электроника…) по названию, производителю или модели. ' +
        'Возвращает категорию, гарантию (дата и статус active/expiring/expired) и дату следующего обслуживания. ' +
        'Вызывай для вопросов «где гарантия на холодильник», «у чего скоро кончается гарантия». ' +
        'Документы не ищет — для них search_household_documents. Ничего не меняет.',
      inputSchema: {
        query: z.string().trim().min(1).max(100).optional().describe('Часть названия, производителя или модели'),
        category: assetCategorySchema.optional().describe('Категория предмета'),
        warranty: warrantyStatusSchema
          .optional()
          .describe('Фильтр по гарантии: active — действует, expiring — истекает в 30 дней, expired — истекла'),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    ({ query, category, warranty }) =>
      safely('найти имущество', async () => {
        const assets = await api.get<AssetDto[]>(`${await api.householdPath()}/assets`, { search: query, category });

        // Фильтра по гарантии в API нет: фильтруем здесь, до обрезки до 20
        const filtered = warranty ? assets.filter((asset) => asset.warrantyStatus === warranty) : assets;

        // Только нужные модели поля: цена, серийный номер и прочее не нужны
        return compact(
          filtered.map((asset) => ({
            id: asset.id,
            name: asset.name,
            category: asset.category,
            manufacturer: asset.manufacturer,
            model: asset.model,
            warrantyUntil: asset.warrantyUntil,
            warrantyStatus: asset.warrantyStatus,
            nextServiceAt: asset.nextServiceAt,
          })),
        );
      }),
  );
}
