# Прогресс

## 27.11 — день 1

### Лев: блок A — скелет API (ветка `chore/api-skeleton`)

Готово:
- Монорепо: один workspace и один lock в корне, скрипты `dev`, `dev:api`, `dev:web`, `lint`, `typecheck`, `test`, `db:*`.
- `.gitignore`: `dist`, `.env`, `*.tsbuildinfo`, сгенерированный Prisma Client.
- API: `ConfigModule` с проверкой `.env` через Zod, порт 3001, префикс `/api`, Swagger на `/api/docs`, глобальный `StandardSchemaValidationPipe`.
- Prisma 7.10.1: схема из методички (9 моделей), миграция `init`, `PrismaService` + глобальный `PrismaModule`.
- `GET /api/health` (API + БД), unit- и e2e-тесты.

Проверено: typecheck, lint, 2 unit + 5 e2e тестов, ручной запуск (`/api/health` 200, Swagger 200, 9 таблиц в БД).

Решения, отличающиеся от методички:
- Валидация: встроенный `StandardSchemaValidationPipe` Nest 12 вместо `nestjs-zod` — тот не поддерживает Nest 12. Использование: `@Body({ schema: createXSchema }) dto: CreateXInput`.
- Prisma 7: генератор `prisma-client`, URL БД в `apps/api/prisma7.config.ts`, адаптер `@prisma/adapter-pg`.
- `.env` лежит в `apps/api/`, а не в корне.
- Postgres 17 (в методичке 16), тесты на Vitest (в методичке Jest).

### Лев: блок B, шаги B1–B2 — `@home/shared` и контракт auth (ветка `chore/shared-auth`)

Готово:
- Пакет `packages/shared` (`@home/shared`): ESM, собирается `tsc` в `dist/` (скрипт `prepare` при `pnpm install`, `dev` — watch). Подключён в api (`workspace:*`).
- Схемы auth: `registerSchema`, `loginSchema`; DTO `UserDto`, `MeDto`, `McpTokenDto`, `HouseholdSummaryDto`; `MEMBER_ROLES`, `MEMBER_ROLE_LABELS`, `AUTH_COOKIE_NAME`.

Проверено: 8 unit-тестов схем, typecheck и lint всего монорепо, e2e api со схемой из shared (400 на неверное тело, нормализация email, схема в Swagger), `nest build`, импорт из Node.

Решение: shared отдаёт собранный JS, а не `.ts` — собранный api (`node dist/main.js`) не умеет выполнять `.ts` из `node_modules`.

### Лев: блок B, шаги B3–B5 — контракты всех сущностей (ветка `chore/shared-contracts`)

Готово:
- B3: массивы значений и `…_LABELS` для всех 7 enum Prisma, `TIMEZONE = 'Europe/Moscow'`, `toDateKey()` и `daysUntil()`.
- B4: `create…Schema` / `update…Schema` (= `create.partial()`) / `…QuerySchema` / `…Dto` для asset, document, expense, payment, task, shopping; `MemberDto`. Ограничения файлов документов (10 МБ; PDF, JPG, PNG, WEBP).
- B5: `DashboardDto`, `getWarrantyStatus()`.

Проверено: 44 unit-теста shared (enum = Prisma, каждая входная схема конвертируется в OpenAPI, пустой PATCH ничего не подставляет, даты по Москве), typecheck, lint, api 2 unit + 5 e2e, `nest build`. `getWarrantyStatus()` проверен вручную на 4 случаях, unit-тест по плану пишет Даниил.

Решения, отличающиеся от методички:
- Даты на входе — ISO-строка + `transform`, а не `z.coerce.date()`: с `Date` Swagger падает на старте.
- В create-схемах нет `.default()`: после `.partial()` default перезаписывал бы поле в PATCH.
- `updateTaskSchema` = `createTaskSchema.partial()` + `status`: выполнение задачи — это `PATCH { status: 'DONE' }`.

Дальше: B6 — подключить `@home/shared` в web (зона Даниила, по согласованию), B7 — PR в dev.

### Лев: CI (ветка `chore/ci`)

Готово: `.github/workflows/ci.yml` — на PR и push в `dev`/`main`: `pnpm install --frozen-lockfile`, `lint`, `typecheck`, unit-тесты. Node из `.nvmrc`, pnpm из `packageManager`, кеш pnpm.

Проверено: те же команды на чистом клоне репо без `.env` — зелёные (shared 44, api 2). Сам workflow проверится на GitHub в первом PR.

Решение: e2e в CI пока не гоняем — им нужен Postgres; запускаем локально.

Нужно от Даниила (владелец репо): Settings → Branches → защита `dev`: merge только через PR и только с зелёным CI.


## 28.11 — день 1

### Даниил: Auth API (ветка `feature/auth-api`)

Готово:

- Реализованы регистрация, вход, выход и получение текущего пользователя.
- Пароли хешируются через bcrypt.
- Регистрация транзакцией создаёт User, Household и Membership с ролью OWNER.
- JWT хранится в httpOnly-cookie `home_token`.
- Входные данные проверяются общими Zod-схемами из `@home/shared`.
- Auth подключён к NestJS и Swagger.
- Проверена интеграция через Next.js proxy.

Проверено:

- typecheck, lint, test и build;
- 13 e2e-тестов;
- Swagger: 201, 200, 204, 400, 401 и 409;
- полный путь Next.js → NestJS → Prisma → PostgreSQL.

## 29.11 — день 2, права доступа к дому

### Даниил: Guards и участники дома (ветка `feature/auth-guards`)

Готово:

- Добавлен `JwtAuthGuard` для проверки JWT из httpOnly-cookie или Bearer-заголовка.
- Добавлен `HouseholdMemberGuard` для проверки членства пользователя в доме.
- Добавлены декораторы `CurrentUser` и `HouseholdId`.
- Создан `AccessModule` с общей логикой доступа.
- `GET /api/auth/me` переведён с ручной проверки токена на `JwtAuthGuard`.
- Добавлен `GET /api/households/:hid/members`.
- Ответ участников использует общий контракт `MemberDto` и не загружает `passwordHash`.

Проверено:

- typecheck, lint и build;
- 3 unit-теста;
- 13 e2e-тестов;
- без авторизации маршрут возвращает 401;
- для чужого дома маршрут возвращает 403;
- для своего дома маршрут возвращает 200 и список участников.

## 29.11 — день 2, общий UI-кит

### Даниил: базовые компоненты интерфейса (ветка `feature/ui-kit`)

Готово:

- Добавлены базовые shadcn-компоненты `Dialog`, `Sheet` и `Skeleton`.
- Базовый `Card` приведён к дизайну проекта: скругление 16 px, рамка без тени и адаптивные отступы.
- Добавлен `StatCard` для отображения показателей.
- Добавлен `Chip` для фильтров с поддержкой `aria-pressed`.
- Добавлен адаптивный `FormDialog`: Dialog на компьютере и нижний Sheet на телефоне.
- Добавлен `EmptyState` для пустых разделов.
- Используется существующий общий `Toaster` из Sonner.
- Временная страница `/ui-preview` удалена после проверки.

Проверено:

- интерфейс на ширине 1440, 820 и 390 px;
- открытие и закрытие Dialog и Sheet;
- переключение Chip;
- отображение Skeleton и EmptyState;
- уведомления Sonner;
- отсутствие горизонтального скролла;
- lint и production build.
### Лев: fix `@home/shared` — необязательные поля (ветка `fix/shared-optional-fields`)

`optionalText`, `optionalDateInput`, `optionalPriceInput`, `optionalId`: `.nullish().transform()` → `.nullable().transform().optional()`. Раньше в выведенных типах (`CreateExpenseInput` и др.) необязательные ключи были обязательными (`comment: string | null | undefined`), и при ручной сборке объекта (тесты, MCP, seed) их приходилось писать явно. Поведение валидации не изменилось. Добавлен тест на уровне типов. Проверено: lint, typecheck, shared 45, api unit 3 + e2e 13, `nest build`.

## 29.11 — воскресенье (фора к дню 2)

### Лев: Expenses API, сервис (ветка `feature/expenses-api`, PR завтра)

Готово:
- `ExpensesModule` + `ExpensesService`: `create`, `findAll` (фильтры `from`/`to`/`category`, новые сверху), `findOne`, `update`, `remove`. Во всех запросах `householdId`; чужая или несуществующая запись → 404.
- Unit-тесты сервиса (4) на изоляцию домов: `householdId` и автор не подменяются через тело, чужая запись → 404, `update`/`delete` до БД не доходят.

Проверено: lint, typecheck, shared 45, api unit 7. Тесты проверены «от обратного»: при перестановке полей в `create` и при удалении без проверки дома они падают.

Дальше (пн 30.11): `ExpensesController` с guards Даниила (уже в `dev`), `getMonthRange` + `GET …/expenses/summary`, PR в `dev`. Доска GitHub Projects и issues дня 2 — утром.

## 30.11 — день 2

### Лев: Expenses API целиком (та же ветка)

Готово:
- `ExpensesController`: `/api/households/:hid/expenses` — GET (фильтры), GET `:id`, POST, PATCH, DELETE (204); `JwtAuthGuard` + `HouseholdMemberGuard` Даниила, `householdId` только из `@HouseholdId()`.
- `GET …/expenses/summary?month=ГГГГ-ММ`: `total`, `byCategory` (крупные сверху), `averageLast3Months` (среднее за 3 полных месяца до выбранного). Месяц по Москве: `getMonthRange`, `shiftMonth`, `currentMonth` в `month-range.ts`.
- e2e (10) на двух настоящих аккаунтах: 401 без cookie, 400 на неверное тело и месяц, 403 на чужой дом, 404 на чужой расход (IDOR), границы месяца по Москве, чужие расходы не попадают в сводку.

Проверено: lint, typecheck, shared 45, api unit 14, e2e 23. Порядок роутов проверен «от обратного»: если `summary` объявить после `:id`, тесты summary падают.


### Лев: Payments API (ветка `feature/payments-api`)

Готово:
- `/api/households/:hid/payments`: GET (`?status`, по сроку), POST (PENDING, категория по умолчанию UTILITIES), PATCH, DELETE (204, созданный оплатой расход остаётся).
- `POST …/payments/:id/pay` → `{ payment, expense }`, идемпотентно: в транзакции проверяем, есть ли уже расход; при гонке второй запрос ловит P2002 на уникальном `Expense.paymentId` и отдаёт расход первого.

Проверено: lint, typecheck, api unit 20 (4 — на pay), e2e 32 (8 — payments: двойной pay → один расход, 5 одновременных pay → один расход, БД отклоняет второй расход на платёж, 403/404 для чужих). Обе линии защиты проверены «от обратного».

Решение: платёж главный. PATCH оплаченного платежа в той же транзакции меняет название, сумму и категорию его расхода. Расход с `paymentId` напрямую не правится и не удаляется (409). Если удалить платёж, расход отвязывается и снова становится обычным.

## 30.11 — день 2, frontend-авторизация

### Даниил: формы входа и регистрации (ветка `feature/auth-ui`)

Готово:

- Web подключён к общим контрактам `@home/shared`.
- Добавлены React Hook Form, Zod Resolver и Zod.
- `api()` теперь выбрасывает `ApiError` с HTTP-статусом.
- Добавлен типизированный `authApi` для register, login, logout и me.
- Добавлен `HouseholdProvider` с текущим пользователем и выбранным домом.
- Добавлена общая форма входа и регистрации.
- Добавлены страницы `/login` и `/register`.
- Добавлен `AuthGate` для гостевых и защищённых страниц.
- Добавлен `useLogout` с очисткой приватного кеша.
- JWT хранится только в httpOnly-cookie.

Проверено:

- клиентская валидация имени, email и пароля;
- получение 401 после удаления cookie;
- активная сессия закрывает `/login` и `/register`;
- состояние ошибки при недоступном API;
- cookie `home_token` имеет флаг HttpOnly;
- lint и production build;
- маршруты `/login` и `/register` присутствуют в сборке.

Ограничение:

- Главная `/` пока является технической страницей и не защищена `AuthGate`.
- Защиту dashboard и кнопку выхода нужно подключить к AppShell Льва после его появления.

## 30.11 — день 2, Inventory API

### Даниил: CRUD имущества (ветка `feature/inventory-api`)

Готово:

- Использованы готовые контракты Asset из `@home/shared`.
- Добавлен тест вычисления статуса гарантии.
- Реализован `InventoryService`.
- Реализованы создание, список, получение, изменение и удаление имущества.
- Добавлены поиск по названию, производителю и модели и фильтр по категории.
- Все операции ограничены проверенным `householdId`.
- Автор предмета берётся из JWT, а не из тела запроса.
- Для одного предмета возвращаются связанные документы и задачи.
- Внутренние `householdId`, `createdById` и `fileKey` не возвращаются.
- Добавлены unit-тесты изоляции домов.
- Добавлены `InventoryController` и `InventoryModule`.
- Inventory подключён к `AppModule` и Swagger.

Проверено:

- создание предмета через Swagger возвращает 201;
- список и фильтры доступны в Swagger;
- typecheck, lint и build;
- 32 unit-теста;
- 33 существующих e2e-теста;
- Prisma P2025 преобразуется в 404;
- unit-тесты подтверждают использование householdId.

Отложено до Inventory UI:

- полная ручная проверка PATCH и DELETE;
- проверка 401, 403 и 404 через пользовательский сценарий;
- отдельные e2e-тесты Inventory API.
## 01.12 — долг дня 2: AppShell

### Лев: AppShell (ветка `feature/app-shell`)

Готово:

- `(dashboard)/layout.tsx`: все закрытые страницы под `AuthGate` Даниила и в `AppShell`. Главная `/` теперь защищена; временная `app/page.tsx` удалена (её место заняла `(dashboard)/page.tsx`).
- `components/layout/`: `Header` (меню, Home, «Мой дом», профиль → «Настройки»), `SidebarDrawer` на `Sheet` (слева, 85% / 290 / 310 px, 280 мс, активный пункт), `HouseholdSwitcher` (пилюля, по клику меню Base UI: список домов с галочкой у текущего, неактивный «Добавить дом — скоро»), `ChatFab` (заглушка AI-чата), `PageHeader`, `LogoutButton`, `nav-items.ts`.
- Пустые страницы разделов: главная, имущество, документы, финансы, дела и покупки, участники, настройки (кнопка «Выйти»), помощь.

Проверено: lint, typecheck, `next build` (13 маршрутов), проверка в headless Chrome на 390 и 1440 px: Drawer закрывается 4 способами (крестик, клик вне, Escape, выбор пункта), активный пункт подсвечен, горизонтальной прокрутки нет. Переключатель проверен с одним и с двумя домами (второй дом добавлен в БД вручную): выбор меняет дом в шапке и галочку, Escape закрывает меню.

Найдено у Даниила (не правили, его файлы):

- `useLogout`: после выхода пользователь попадает на `/` со старыми данными. `queryClient.clear()` не обновляет уже смонтированный `useQuery` в `HouseholdProvider`, guest-`AuthGate` видит старого `me` и редиректит на `/`. Проверенный фикс: `window.location.replace("/login")` вместо `router.replace` — полная перезагрузка сбрасывает кеш и скрытые (Activity) страницы с приватными данными.
- `sheet.tsx`: по методичке фон под Drawer — `backdrop-blur` 10 px + `bg-black/20`, сейчас `blur-xs` + `bg-black/10`.
- В dev Next пишет «Could not validate … instant navigation» для всех страниц под `AuthGate` (и `/login`): клиентская проверка сессии рендерит Skeleton вместо страницы. Не ошибка работы, решить вместе (`export const instant = false` или перенос проверки сессии).

## 01.12 — деплой на VPS вместо Vercel + Railway

Решение команды: деплой на VPS Льва (Ubuntu, 2 ядра, 2 ГБ + swap), на место kairos, домен kaiross.site на время разработки.

### Лев: Docker и прод-стек (ветка `chore/deploy`)

Готово:

- `apps/api/Dockerfile`, `apps/web/Dockerfile` (сборка из корня монорепо, pnpm 12.9.1, Node 24), `.dockerignore`.
- `deploy/compose.prod.yaml`: Caddy (HTTPS, `/api/*` → api, остальное → web), api (`prisma migrate deploy` при старте), web, Postgres 17 без открытых портов; явное имя проекта `home`, чтобы не пересечься со стеком kairos (`deploy`).
- `deploy/Caddyfile`, `deploy/.env.example` (без секретов), `deploy/README.md` (первый запуск, обновление, откат на kairos).

Проверено локально (`-p home-prodtest`, домен localhost, сертификат Caddy): сборка обоих образов, миграции при старте, `/api/health` через Caddy, редирект HTTP → HTTPS, cookie `HttpOnly; Secure; SameSite=Lax`, Swagger, браузерная проверка AppShell через прод-стек. Память в работе: ~235 МБ на весь стек.

Найдено и исправлено: `prisma generate` выбирает расширение импортов по `tsconfig.json` — его нужно копировать в образ до `pnpm install`, иначе клиент импортирует `.ts` и api падает при старте.

## 01.12 — день 3

### Лев: Tasks API (ветка `feature/tasks-api`)

Готово:

- `/api/households/:hid/tasks`: GET `?filter=all|today|upcoming|done`, GET `/stats` (`active`, `today`, `doneThisWeek`), GET `/:id`, POST, PATCH (выполнить = `{ status: 'DONE' }`), DELETE.
- `today` = не выполнено и срок сегодня или просрочено; `upcoming` = не выполнено и срок с завтра; без срока — только во «Все». Границы дня и недели — по Москве.
- `completedAt` ставит сервер: TODO → DONE — «сейчас», повторный DONE время не сдвигает, DONE → TODO — null.
- `assigneeId` и `assetId` из тела проверяются: исполнитель должен состоять в доме, предмет — принадлежать дому, иначе 400.
- Помощники дат перенесены из `modules/expenses/month-range.ts` в `common/dates/moscow-ranges.ts` (нужны расходам, делам и дашборду), добавлен `getWeekRange`.

Проверено: lint, typecheck, api unit 46, e2e 40 (7 — tasks), Swagger. Три правила проверены «от обратного»: проверка связей, повторный DONE, `today` без выполненных.

### Лев: Shopping API (ветка `feature/shopping-api`, отведена от `feature/tasks-api`)

Готово: `/api/households/:hid/shopping` — GET (некупленное сверху, новые первыми), POST, PATCH (купили = `{ isBought: true }`), DELETE.

Проверено: lint, typecheck, api unit 49 (3 — shopping), e2e 44 (4 — shopping). Изоляция домов проверена «от обратного»: без `householdId` в списке падают unit- и e2e-тест.

### Лев: Dashboard API (ветка `feature/dashboard-api`, отведена от `feature/shopping-api`)

Готово: `GET /api/households/:hid/dashboard` — всё для главной одним запросом:

- карточки: имущество (всего, гарантия кончается в ближайшие 30 дней), финансы (расходы за текущий месяц по Москве, неоплаченные платежи), документы (всего), дела (активные, на сегодня — то же правило `filterWhere('today')`, что у вкладки «Сегодня»);
- `upcomingEvents`: 5 ближайших событий за сегодня + 14 дней из четырёх источников — неоплаченные платежи, невыполненные дела, конец гарантии, обслуживание. Ссылки: `/finances`, `/tasks`, `/inventory/:id`; `amount` только у платежей.
- 11 независимых запросов идут разом через `Promise.all`; своих таблиц у дашборда нет.

Решение на обсуждение с Даниилом: просроченные платежи и дела считаются в карточках, но в «Ближайшие события» не попадают (окно начинается с сегодняшнего дня).

Проверено: lint, typecheck, api unit 53 (4 — dashboard), e2e 47 (3 — dashboard). «От обратного»: оплаченный платёж в событиях и сломанная сортировка — тесты падают.
## 01.12 — исправление навигации авторизации

Готово:

- После выхода выполняется полная загрузка `/login`.
- После входа выполняется полная загрузка главной страницы.
- Устранено сохранение старого состояния `HouseholdProvider`.
- Выход и повторный вход проверены вручную.

Проверено:

- lint;
- typecheck;
- production build.

## 01.12 — день 3, Inventory UI

### Даниил: интерфейс имущества (`feature/inventory-ui`)

Готово:

- Добавлен типизированный Inventory API-клиент.
- Добавлены React Query hooks для списка, карточки и мутаций.
- Кеш имущества разделён по домам, фильтрам и предметам.
- Добавлено форматирование стоимости, дат и гарантии.
- Реализована общая форма создания и редактирования.
- Добавлены адаптивная таблица и мобильные карточки.
- Реализованы поиск и фильтрация по категориям.
- Добавлены показатели количества и состояния гарантии.
- Реализована карточка предмета с документами и задачами.
- Добавлены редактирование и удаление с подтверждением.

Проверено:

- создание, просмотр, изменение и удаление имущества;
- сохранение данных после обновления страницы;
- поиск и категории;
- очистка необязательных полей;
- отмена и подтверждение удаления;
- адаптивность на 390, 820 и 1440 px;
- typecheck, lint и production build.

## 01.12 — день 3, Documents API

### Даниил: защищённое хранилище документов (`feature/documents-api`)

Готово:

- Добавлена конфигурация локального файлового хранилища.
- Добавлен StorageService с безопасными ключами UUID.
- Добавлена проверка сигнатур PDF, JPG, PNG и WEBP.
- Реализован DocumentsService.
- Добавлены список, загрузка, просмотр, скачивание, изменение и удаление документов.
- Все операции ограничены проверенным householdId.
- Запрещена привязка документа к предмету другого дома.
- Внутренний fileKey не возвращается клиенту.
- При ошибке БД выполняется компенсационное удаление файла.
- Добавлены unit-тесты DocumentsService.

Проверено:

- 3 unit-теста DocumentsService;
- 49 тестов API;
- маршруты присутствуют в Swagger;
- typecheck, lint и production build.

Отложено на завтра:

- загрузка настоящих файлов через Swagger;
- ручная проверка просмотра, скачивания, PATCH и DELETE;
- проверка ответов 401, 403, 404, 413 и 415;
- проверка сохранения файла после перезапуска API.
## 01.12 — день 3, Finances UI

### Лев: интерфейс финансов (`feature/finances-ui`)

Готово (`features/finances/{api,hooks,components}`, по образцу `features/inventory`):

- 3 счётчика: расходы за месяц, среднее за 3 месяца, число и сумма неоплаченных платежей.
- «Расходы по категориям» полосками (доля от суммы месяца), без графиков.
- «Предстоящие платежи»: срок «Сегодня / Завтра / до 4 дек.», просроченные — красным; кнопка «Оплачено» и удаление с подтверждением.
- «История расходов»: клик по строке — редактирование и удаление; расход от оплаты платежа помечен замком и не редактируется (как на backend).
- Формы расхода и платежа в `FormDialog`, проверка общими Zod-схемами из `@home/shared`.
- После любого действия обновляются все финансовые запросы дома (`financeKeys.household`): «Оплачено» меняет и платежи, и историю, и сводку.

Проверено: typecheck, lint; в браузере на ПК и 390 px — пустое состояние, ошибки формы, расход, два платежа (один просроченный), «Оплачено» → расход в истории и сумма 3 400 ₽, правка и удаление расхода, нет горизонтальной прокрутки.

Не сделано: редактирование платежа в UI (API есть).
## 01.12 — единый формат ошибок API

Готово:

- Добавлен глобальный HttpExceptionFilter.
- Ошибки возвращают statusCode, code, message и необязательные details.
- Ошибки валидации сохраняются в details.
- Занятый email обозначается кодом EMAIL_TAKEN.
- Внутренние ошибки логируются на сервере без раскрытия клиенту.
- Добавлены 5 unit-тестов фильтра.

Проверено:

- 61 unit-тест;
- 47 e2e-тестов;
- typecheck, lint и production build;
- git diff --check.

Ручная проверка Documents API остаётся отложенной.

## 02.12 — день 4, Tasks UI

### Лев: дела и покупки (`feature/tasks-ui`)

Готово (`features/tasks/{api,hooks,components}`, страница `/tasks`):

- Вкладки «Задачи / Покупки» внутри одного раздела (методичка).
- Задачи: счётчики из `GET /tasks/stats` (активные, на сегодня, выполнено за неделю), чипы-фильтры Все / Сегодня / Предстоящие / Выполненные, список с чекбоксом и бейджами (срок, «Я» / «Семья», категория, предмет); просрочка — красным.
- Чекбокс = `PATCH { status }`; после любого действия обновляются все списки и счётчики дома (`taskKeys.household`).
- Форма задачи: название, срок, исполнитель «Я» / «Семья», категория; в «Дополнительно» — предмет (из `useInventory`) и описание. Клик по задаче — правка и удаление с подтверждением.
- Покупки: строка добавления (Enter, поле очищается, курсор остаётся), отметка «купили» чекбоксом, удаление без подтверждения.
- `export const instant = false` на странице — как у главной.

Проверено: typecheck, lint; в браузере на ПК и 390 px — пустые состояния, ошибки форм, 4 задачи с разными сроками раскладываются по фильтрам, галочка меняет счётчики 4/2/0 → 3/1/1, правка исполнителя, привязка к предмету, покупки (добавление по Enter, «купили» уходит вниз, удаление), без горизонтальной прокрутки и ошибок в консоли.
