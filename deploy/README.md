# Деплой Home на VPS

Схема: `Caddy (80/443, HTTPS)` → `/api/*` в **api** (NestJS), остальное в **web** (Next.js) → **db** (Postgres 17).
Всё в Docker Compose, файл `compose.prod.yaml`. Секреты — в `deploy/.env` на сервере (в Git его нет).

Сервер: Ubuntu, 2 ядра, 2 ГБ RAM + 2 ГБ swap. В работе стек занимает ~250 МБ;
тяжёлая только сборка Next, поэтому образы собираем **по очереди**, а не оба сразу.

## Первый запуск

```bash
# 1. Код
cd /opt && git clone https://github.com/dkirillow/Home.git home
cd /opt/home && git checkout main         # на проде всегда main; dev — для разработки

# 2. Секреты
cd deploy && cp .env.example .env
openssl rand -hex 24                       # → POSTGRES_PASSWORD
openssl rand -hex 32                       # → JWT_SECRET
nano .env                                  # вставить значения, проверить DOMAIN

# 3. Сборка образов — по одному, чтобы хватило памяти
docker compose -f compose.prod.yaml build api
docker compose -f compose.prod.yaml build web

# 4. Освободить порты 80/443: остановить kairos (данные его базы остаются в volume)
cd /opt/kairos/deploy && docker compose down

# 5. Запуск
cd /opt/home/deploy && docker compose -f compose.prod.yaml up -d
docker compose -f compose.prod.yaml ps
curl https://$(grep DOMAIN .env | cut -d= -f2)/api/health   # {"status":"ok","db":"up"}
```

## Автодеплой (CD)

Merge в `main` → GitHub Actions (`.github/workflows/deploy.yml`) прогоняет CI → по ssh запускает
`deploy/deploy.sh` на сервере. Скрипт: `git merge --ff-only origin/main` → сборка api и web по очереди →
`up -d` → проверка `/api/health`. Merge в `dev` ничего не деплоит.
Передеплоить без нового коммита: Actions → Deploy → Run workflow.

Настройка один раз:

```bash
# 1. На своём компьютере: отдельный ключ только для деплоя (без пароля — Actions не сможет его ввести)
ssh-keygen -t ed25519 -N "" -C "home-deploy" -f ~/.ssh/home_deploy

# 2. Там же собрать строку для сервера: этому ключу разрешён ТОЛЬКО deploy.sh (ни shell, ни проброса портов)
echo "command=\"/opt/home/deploy/deploy.sh\",no-port-forwarding,no-X11-forwarding,no-agent-forwarding,no-pty $(cat ~/.ssh/home_deploy.pub)"
#    → эту строку дописать в ~/.ssh/authorized_keys пользователя, который владеет /opt/home

# 3. Отпечаток сервера для known_hosts (сверить с ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub на сервере)
ssh-keyscan -t ed25519 kaiross.site
```

4. GitHub → Settings → Environments → `production` → секреты:
   `DEPLOY_SSH_KEY` (содержимое `~/.ssh/home_deploy`, приватный ключ), `DEPLOY_KNOWN_HOSTS` (вывод `ssh-keyscan`),
   `DEPLOY_HOST` (`kaiross.site`), `DEPLOY_USER` (пользователь из шага 2).
5. Settings → Branches: защитить `main` — только через PR и с зелёным CI.

## Обновление руками

Если Actions недоступен — то же самое одной командой на сервере: `/opt/home/deploy/deploy.sh`.
Или по шагам:

```bash
cd /opt/home && git pull
cd deploy
docker compose -f compose.prod.yaml build api
docker compose -f compose.prod.yaml build web
docker compose -f compose.prod.yaml up -d      # пересоздаст только изменившиеся контейнеры
docker image prune -f                          # удалить старые образы, иначе забьют диск
```

Новые миграции Prisma применяются сами при старте api (`prisma migrate deploy`).

## Полезное

```bash
docker compose -f compose.prod.yaml logs -f api        # логи api (Ctrl+C — выйти)
docker compose -f compose.prod.yaml restart web        # перезапустить один сервис
docker compose -f compose.prod.yaml down               # остановить Home (данные остаются)
```

## Демо-аккаунт (seed)

Вход: **demo@home.app / demo12345**. Seed пересоздаёт только демо-аккаунт (и его участника `maria.demo@home.app`),
чужие аккаунты не трогает. Все даты считаются от «сегодня», поэтому перезапускать утром перед защитой:

```bash
cd /opt/home/deploy
docker compose -f compose.prod.yaml exec api node dist/seed/seed.js
# → Seed готов: demo@home.app / demo12345, дом «Квартира на Лесной». ...
```

Локально: `pnpm db:seed` из корня (собирает api и запускает seed с `apps/api/.env`).

Вернуть kairos: `docker compose -f compose.prod.yaml down` здесь, затем `cd /opt/kairos/deploy && docker compose up -d`.

**Не запускать `down -v`**: флаг `-v` удаляет volumes, то есть базу и сертификаты.
