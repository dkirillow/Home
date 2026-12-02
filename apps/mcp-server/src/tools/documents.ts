// 3. search_household_documents — поиск документов (чеки, гарантии, инструкции) без чтения файлов
import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { documentTypeSchema, type AssetDto, type DocumentDto } from '@home/shared';

import type { ApiClient } from '../api-client.js';
import { compact, safely } from './result.js';

export function registerDocumentsTool(server: McpServer, api: ApiClient) {
  server.registerTool(
    'search_household_documents',
    {
      title: 'Поиск документов',
      description:
        'Ищет документы дома (чеки, гарантийные талоны, инструкции, договоры) по названию или имени файла, ' +
        'типу или предмету, к которому они привязаны. Возвращает только описание документа — содержимое файлов не читает. ' +
        'Вызывай для вопросов «какие документы на стиральную машину», «где чек на телевизор». Ничего не меняет.',
      inputSchema: {
        query: z.string().trim().min(1).max(100).optional().describe('Часть названия документа или имени файла'),
        type: documentTypeSchema.optional().describe('Тип документа'),
        assetName: z
          .string()
          .trim()
          .min(1)
          .max(100)
          .optional()
          .describe('Название предмета, документы которого нужны, например «стиральная машина»'),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    ({ query, type, assetName }) =>
      safely('найти документы', async () => {
        const base = await api.householdPath();

        // Документы и (если просили) подходящие предметы — параллельно: запросы не зависят друг от друга
        const [documents, assets] = await Promise.all([
          api.get<DocumentDto[]>(`${base}/documents`, { search: query, type }),
          assetName ? api.get<AssetDto[]>(`${base}/assets`, { search: assetName }) : null,
        ]);

        // Предмет указан → оставляем документы, привязанные к найденным предметам
        const assetIds = assets ? new Set(assets.map((asset) => asset.id)) : null;
        const filtered = assetIds
          ? documents.filter((document) => document.assetId !== null && assetIds.has(document.assetId))
          : documents;

        // Путь к файлу на диске модели не отдаём
        return compact(
          filtered.map((document) => ({
            id: document.id,
            title: document.title,
            type: document.type,
            documentDate: document.documentDate,
            assetId: document.assetId,
          })),
        );
      }),
  );
}
