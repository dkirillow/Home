// Тут собирается MCP-сервер: имя, версия и 7 инструментов. Транспорт (stdio, позже HTTP) подключается снаружи
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';

import type { ApiClient } from './api-client.js';
import { registerDocumentsTool } from './tools/documents.js';
import { registerInventoryTool } from './tools/inventory.js';
import { registerOverviewTool } from './tools/overview.js';
import { registerPaymentSummaryTool } from './tools/payment-summary.js';
import { registerPaymentsTool } from './tools/payments.js';
import { registerTasksTools } from './tools/tasks.js';

// Инструкции сервера — аналог системного промпта встроенного чата (apps/api/src/modules/ai/ai.prompt.ts):
// MCP-клиент (Claude Desktop и др.) передаёт их модели при подключении. Правила те же, что у нашего чата,
// чтобы на один вопрос оба отвечали одинаково
export const SERVER_INSTRUCTIONS = [
  'Home — данные одного дома: имущество, документы, платежи, задачи и покупки. Отвечай только по результатам инструментов, ничего не выдумывай.',
  'В финансовых вопросах «потратили», «траты», «расходы», «заплатили» и «оплатили» — синонимы. Не исправляй формулировку пользователя.',
  'Сколько потратили / заплатили / оплатили за месяц → get_household_payments: только оплаченные платежи, по дню оплаты.',
  'Что нужно оплатить, какие платежи впереди → get_upcoming_payments. Не прибавляй неоплаченные платежи к потраченной сумме.',
  'Называй источник: «По данным Home, в этом месяце оплачено …». Не утверждай, что это все банковские расходы пользователя.',
].join('\n');

// api передаём снаружи: в stdio — с токеном из env, в HTTP — с токеном из заголовка запроса, в тестах — фейк
export function createServer(api: ApiClient): McpServer {
  const server = new McpServer({ name: 'home-mcp', version: '0.1.0' }, { instructions: SERVER_INSTRUCTIONS });

  registerOverviewTool(server, api);
  registerInventoryTool(server, api);
  registerDocumentsTool(server, api);
  registerPaymentSummaryTool(server, api); // get_household_payments: оплачено за месяц
  registerPaymentsTool(server, api);
  registerTasksTools(server, api); // get_household_tasks + create_household_task

  return server;
}
