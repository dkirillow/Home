// Тут собирается MCP-сервер: имя, версия и 7 инструментов. Транспорт (stdio, позже HTTP) подключается снаружи
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';

import type { ApiClient } from './api-client.js';
import { registerDocumentsTool } from './tools/documents.js';
import { registerInventoryTool } from './tools/inventory.js';
import { registerOverviewTool } from './tools/overview.js';
import { registerPaymentSummaryTool } from './tools/payment-summary.js';
import { registerPaymentsTool } from './tools/payments.js';
import { registerTasksTools } from './tools/tasks.js';

// api передаём снаружи: в stdio — с токеном из env, в HTTP — с токеном из заголовка запроса, в тестах — фейк
export function createServer(api: ApiClient): McpServer {
  const server = new McpServer({ name: 'home-mcp', version: '0.1.0' });

  registerOverviewTool(server, api);
  registerInventoryTool(server, api);
  registerDocumentsTool(server, api);
  registerPaymentSummaryTool(server, api); // get_household_payments: оплачено за месяц
  registerPaymentsTool(server, api);
  registerTasksTools(server, api); // get_household_tasks + create_household_task

  return server;
}
