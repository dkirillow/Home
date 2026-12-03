# Home

Адаптивное веб-приложение «дом, который помнит всё за тебя». Имущество с гарантиями, документы и чеки,
платежи, домашние дела и покупки — в одном доме (Household), плюс AI-помощник, который отвечает
по вашим данным и ничего не придумывает.

**Прод:** https://kaiross.site · **Демо-аккаунт:** `demo@home.app` / `demo12345`

## Возможности

| Раздел | Что умеет |
| --- | --- |
| Главная | 4 карточки-сводки и «Ближайшие события»: сроки задач, платежей, обслуживания |
| Имущество | Предметы с ценой, датой покупки и гарантией; статус гарантии считается автоматически; чек прикрепляется к предмету |
| Документы | PDF / JPG / PNG / WEBP до 10 МБ, поиск, фильтр по типу, скачивание только через API с проверкой доступа |
| Финансы | Предстоящие платежи, «Оплачено» (идемпотентно), сумма за месяц и платежи по категориям |
| Дела и покупки | Задачи с исполнителем, категорией, сроком и привязкой к предмету; список покупок |
| Home AI | Чат с вопросами о доме: вызывает наши инструменты; черновик задачи сохраняется только после «Создать» |
| MCP | Те же инструменты для Claude Desktop и других MCP-клиентов, по токену из «Настроек» |
| Участники, Настройки, Помощь | Состав дома и роли, профиль и MCP-токен, ответы по разделам |

## Архитектура

```
                      ┌───────────── Caddy (HTTPS) ─────────────┐
браузер ──────────────▶  /*      → web  (Next.js 16, React 19)  │
                      │  /api/*  → api  (NestJS 12)             │
                      └─────────────────────┬───────────────────┘
                                            │
                     ┌──────────────────────┼──────────────────────┐
                     ▼                      ▼                      ▼
          REST /api/households/:hid/…   AiModule (direct)     uploads (volume)
          JwtAuthGuard                  7 инструментов          файлы документов
          + HouseholdMemberGuard        → те же сервисы
                     │                      │
                     └──────────┬───────────┘
                                ▼
                       PostgreSQL 17 (Prisma 7)

Claude Desktop ──stdio──▶ apps/mcp-server ──fetch + Bearer MCP-токен──▶ тот же REST API
```

**Главное правило: вся бизнес-логика и права — только в NestJS.** Сайт, AI-чат и MCP — клиенты одного API.

- **Изоляция домов.** Все ресурсы живут под `/api/households/:hid/…`. `JwtAuthGuard` проверяет пользователя
  (httpOnly-cookie или `Authorization: Bearer`), `HouseholdMemberGuard` — что он состоит в доме `:hid` (иначе 403).
  В сервисах каждый запрос с `where: { id, householdId }`: чужая запись по id → 404, не раскрываем, что она есть.
- **AI не выдумывает цифры.** Модель не видит БД: она вызывает инструменты (платежи, имущество, документы, задачи),
  суммы считает API. `householdId` берётся из guard, а не из ответа модели. Менять данные AI не может —
  только предложить черновик задачи, который сохраняет пользователь. Запросы к чату ограничены по частоте.
- **Один набор инструментов — два транспорта.** Чат вызывает инструменты прямо внутри API (`AI_TOOLS_MODE=direct`):
  быстрее, проще права. MCP-сервер отдаёт те же 7 инструментов с теми же названиями внешним клиентам
  и ходит в API как обычный клиент — своей БД и ключа LLM у него нет.
- **Деньги** — целые рубли (`Int`). «Оплачено» идемпотентно: транзакция + уникальный `paymentId` у расхода,
  двойной клик не создаст второй.
- **Даты** — календарные дни по Москве (`toDateKey` в `@home/shared`): «сегодня» и «просрочено»
  не зависят от часового пояса сервера.
- **Общие контракты** — Zod-схемы в `packages/shared`: одна валидация в форме, в API (`nestjs-zod`) и в MCP.

## Стек

| Слой | Технологии |
| --- | --- |
| Frontend | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, shadcn/ui (Base UI), TanStack Query, react-hook-form, Lucide |
| Backend | NestJS 12, Prisma 7 + PostgreSQL 17, JWT, Zod (nestjs-zod), Swagger, Throttler |
| AI | Vercel AI SDK 6, OpenAI-совместимый провайдер Polza (`openai/gpt-4o-mini`) |
| MCP | `@modelcontextprotocol/sdk`, транспорт stdio |
| Инфраструктура | pnpm workspaces, Docker Compose, Caddy (HTTPS), GitHub Actions (CI и деплой на VPS) |
| Тесты | Vitest: unit и e2e (supertest, настоящая БД), MCP-клиент в памяти |

## Структура

| Папка | Что это |
| --- | --- |
| `apps/web` | Next.js: страницы в `src/app`, разделы в `src/features/<раздел>/{api,hooks,components}` |
| `apps/api` | NestJS: модули в `src/modules`, guards в `src/common`, схема БД в `prisma/schema.prisma`, seed в `src/seed` |
| `apps/mcp-server` | MCP-сервер: 7 инструментов поверх REST API ([README](apps/mcp-server/README.md)) |
| `packages/shared` | `@home/shared`: Zod-схемы, типы DTO, даты, статус гарантии |
| `deploy` | прод: `compose.prod.yaml`, Caddyfile, `deploy.sh` ([README](deploy/README.md)) |

## Локальный запуск

Нужны Node.js 24 (LTS), pnpm 12 и Docker.

```bash
nvm use                                   # Node 24 из .nvmrc
pnpm install                              # зависимости + Prisma Client + сборка @home/shared
cp apps/api/.env.example apps/api/.env    # заполнить пароль БД и JWT_SECRET (и LLM_API_KEY для чата)
cp apps/web/.env.example apps/web/.env
pnpm db:up                                # Postgres в Docker на порту 5433
pnpm db:migrate                           # применить миграции
pnpm db:seed                              # демо-аккаунт demo@home.app / demo12345
pnpm dev                                  # web :3000 + api :3001
```

Открыть http://localhost:3000 и войти демо-аккаунтом. API: http://localhost:3001/api/health → `{"status":"ok","db":"up"}`,
Swagger — http://localhost:3001/api/docs.

## Переменные окружения

`apps/api/.env`:

| Переменная | Зачем |
| --- | --- |
| `PORT` | порт API, по умолчанию 3001 |
| `DATABASE_URL` | строка подключения к Postgres |
| `JWT_SECRET`, `JWT_EXPIRES_IN` | подпись и срок сессии (7d) |
| `WEB_ORIGIN` | адрес фронта для CORS и cookie |
| `STORAGE_DIR` | папка файлов документов (`./uploads`) |
| `LLM_API_KEY` | ключ провайдера модели; пусто — работает всё, кроме чата |
| `LLM_BASE_URL`, `LLM_MODEL` | OpenAI-совместимый провайдер и модель (по умолчанию Polza, `openai/gpt-4o-mini`) |
| `AI_TOOLS_MODE` | `direct` — инструменты вызываются внутри API |

`apps/web/.env`: `API_URL` — куда Next.js проксирует `/api/*` (локально `http://localhost:3001`).

`apps/mcp-server/.env`: `HOME_API_URL` (адрес API с `/api`), `HOME_API_TOKEN` (MCP-токен из «Настроек»),
`HOME_HOUSEHOLD_ID` (необязательно, иначе первый дом).

Прод — `deploy/.env`, см. [deploy/README.md](deploy/README.md). Секреты только в `.env`, в Git лежат `.env.example`.

## MCP: Claude Desktop и другие клиенты

Инструменты: `get_household_overview`, `search_home_inventory`, `search_household_documents`,
`get_household_payments`, `get_upcoming_payments`, `get_household_tasks`, `create_household_task`.

1. Собрать сервер: `pnpm install && pnpm --filter mcp-server build`.
2. На сайте: «Настройки» → «Свой AI-клиент (MCP)» → «Создать токен». Токен — JWT со `scope: 'mcp'` на 30 дней;
   API принимает его только в заголовке `Authorization` и не даёт выпустить им новый токен.
3. Там же скопировать готовый блок для `claude_desktop_config.json` (адрес API и ID дома уже подставлены),
   вписать полный путь к `node` и к `apps/mcp-server/dist/stdio.js`, перезапустить Claude Desktop.

Проверка без Claude Desktop: `pnpm --filter mcp-server inspector`. Подробнее — [apps/mcp-server/README.md](apps/mcp-server/README.md).

## Команды и тесты

| Команда | Что делает |
| --- | --- |
| `pnpm dev` | web и api вместе (`pnpm dev:api` / `pnpm dev:web` — по отдельности) |
| `pnpm lint` / `pnpm typecheck` / `pnpm test` | проверки и unit-тесты во всех пакетах (то же запускает CI) |
| `pnpm --filter api test:e2e` | e2e API на настоящей БД (нужен `pnpm db:up`) |
| `pnpm db:up` / `pnpm db:migrate` / `pnpm db:studio` | Postgres, миграции, Prisma Studio |
| `pnpm db:seed` | пересоздать демо-аккаунт |

Что покрыто: unit — shared, сервисы и guards API, AI-инструменты, каждый MCP-инструмент через MCP-клиент;
e2e — вход и MCP-токен, платежи (идемпотентное «Оплачено», сумма за месяц), задачи, покупки, главная, AI.
Изоляция проверяется в e2e: чужой дом → 403, чужая запись через свой дом → 404.

## Деплой

VPS + Docker Compose: `Caddy → web / api → Postgres`, база и файлы документов — в volumes, миграции применяются
при старте API. Выкатка — `deploy/deploy.sh` на сервере (из GitHub Actions после merge в `main` или руками).
Подробно: [deploy/README.md](deploy/README.md).

Сейчас из сети сервера недоступен провайдер модели Polza, поэтому AI на проде работает через временный
SSH-туннель («AI через туннель» в deploy/README). Постоянное решение — перенос сервера или смена провайдера
через `LLM_BASE_URL`.

## Git

Ветки от `dev`: короткие `feature/…`, `fix/…`, `chore/…`, `docs/…`; Conventional Commits на русском; слияние через PR
с зелёным CI. `main` — только релизы. Схему БД меняет только Лев отдельным PR `chore/db-*`.

## Команда

| | Зоны ответственности |
| --- | --- |
| **Даниил** | дизайн-система и UI-кит, регистрация и вход, дом и участники (API), имущество, документы и хранилище файлов, AI-модуль и чат |
| **Лев** | монорепо и Docker, Prisma (схема, миграции, seed), `@home/shared`, AppShell, финансы, дела и покупки, главная и Dashboard API, MCP-сервер и MCP-токен, страницы «Участники» / «Настройки» / «Помощь», CI/CD и деплой на VPS |
