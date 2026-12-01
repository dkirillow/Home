# Деплой Home на VPS

Схема: `Caddy (80/443, HTTPS)` → `/api/*` в **api** (NestJS), остальное в **web** (Next.js) → **db** (Postgres 17).
Всё в Docker Compose, файл `compose.prod.yaml`. Секреты — в `deploy/.env` на сервере (в Git его нет).

Сервер: Ubuntu, 2 ядра, 2 ГБ RAM + 2 ГБ swap. В работе стек занимает ~250 МБ;
тяжёлая только сборка Next, поэтому образы собираем **по очереди**, а не оба сразу.

## Первый запуск

```bash
# 1. Код
cd /opt && git clone https://github.com/dkirillow/Home.git home
cd /opt/home && git checkout dev          # пока идёт разработка; к релизу — main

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

## Обновление после merge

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

Вернуть kairos: `docker compose -f compose.prod.yaml down` здесь, затем `cd /opt/kairos/deploy && docker compose up -d`.

**Не запускать `down -v`**: флаг `-v` удаляет volumes, то есть базу и сертификаты.
