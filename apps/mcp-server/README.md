# mcp-server — инструменты Home для AI

MCP-сервер даёт AI-клиентам (Claude Desktop, MCP Inspector, позже наш чат) 7 инструментов по дому.
Данные берёт **только из REST API** с токеном пользователя: своей БД, копии бизнес-логики,
ключа LLM и `JWT_SECRET` здесь нет. Что можно пользователю — решает API.

```
Claude Desktop ──stdio──▶ mcp-server ──fetch + Bearer──▶ api /api/households/:hid/... ──▶ Postgres
```

| Инструмент | Запрос в API | Меняет данные |
|---|---|---|
| `get_household_overview` | `GET /dashboard` | нет |
| `search_home_inventory` | `GET /assets?search&category` (+ фильтр гарантии) | нет |
| `search_household_documents` | `GET /documents?search&type` (+ `/assets` для `assetName`) | нет |
| `get_household_payments` | `GET /payments/summary?month` (+ `GET /payments?status=PAID` для категории) | нет |
| `get_upcoming_payments` | `GET /payments?status=PENDING` (+ окно N дней) | нет |
| `get_household_tasks` | `GET /tasks?filter` | нет |
| `create_household_task` | `POST /tasks` | **да** (`readOnlyHint: false`) |

Названия, аргументы и форма ответов совпадают с режимом `AI_TOOLS_MODE=direct` в `apps/api/src/modules/ai`
(с 03.12 вместо `get_household_expenses` — `get_household_payments`: Home учитывает только платежи).
Ошибка API не роняет инструмент: он возвращает `isError: true` и текст вида «Не удалось получить платежи: 401 …».

## Запуск локально (stdio)

```bash
pnpm --filter mcp-server build
cp apps/mcp-server/.env.example apps/mcp-server/.env   # вписать HOME_API_TOKEN
pnpm --filter mcp-server inspector                     # MCP Inspector в браузере
```

Токен: на сайте «Настройки» → «Свой AI-клиент (MCP)» → «Создать токен» (`POST /api/auth/mcp-token`, JWT со `scope: 'mcp'`, живёт 30 дней, принимается только в заголовке `Authorization`). Там же — готовый блок конфига для Claude Desktop с адресом API и ID дома.

## Claude Desktop

`~/Library/Application Support/Claude/claude_desktop_config.json`, в `mcpServers`:

```json
"home": {
  "command": "/полный/путь/к/node",
  "args": ["/полный/путь/к/Home/apps/mcp-server/dist/stdio.js"],
  "env": {
    "HOME_API_URL": "http://localhost:3001/api",
    "HOME_API_TOKEN": "MCP-токен из «Настроек»"
  }
}
```

`command` — полный путь (`which node`): Claude Desktop не видит PATH из nvm. После правки — перезапустить Claude Desktop.

## Тесты

```bash
pnpm --filter mcp-server test
```

Каждый инструмент вызывается настоящим MCP-клиентом через транспорт в памяти, api-client — фейковый:
проверяем путь и параметры запроса, обрезку до 20 записей и что ошибка API → `isError`.

## Дальше (день 5)

Streamable HTTP `/mcp`: токен из заголовка `Authorization` каждого запроса → тот же `createApiClient`;
без токена — 401 до вызова инструмента. Dockerfile и сервис в `deploy/compose.prod.yaml`.
