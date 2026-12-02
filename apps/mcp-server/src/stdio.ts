// Запуск по stdio: так сервер подключают Claude Desktop и MCP Inspector на этом компьютере.
// Токен пользователя — из env (HOME_API_TOKEN), его пишут в конфиг клиента.
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';

import { createApiClient } from './api-client.js';
import { createServer } from './server.js';

const baseUrl = process.env.HOME_API_URL ?? 'http://localhost:3001/api';
const token = process.env.HOME_API_TOKEN;

// stdout занят протоколом MCP: любой console.log сломал бы обмен. Логи — только в stderr
if (!token) {
  console.error('home-mcp: не задан HOME_API_TOKEN (JWT пользователя, см. .env.example)');
  process.exit(1);
}

const api = createApiClient({ baseUrl, token, householdId: process.env.HOME_HOUSEHOLD_ID || undefined });
await createServer(api).connect(new StdioServerTransport());

console.error(`home-mcp: запущен по stdio, API ${baseUrl}`); // токен в лог не пишем
