# Образ API (NestJS + Prisma). Собирается из КОРНЯ репозитория:
#   docker build -f apps/api/Dockerfile .
# Корень нужен, потому что api зависит от packages/shared и общего pnpm-lock.yaml.

FROM node:24-slim

# pnpm той же версии, что в package.json (packageManager)
RUN npm install -g pnpm@12.9.1
# openssl нужен движку миграций Prisma
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# 1. Сначала только то, что нужно для установки зависимостей.
#    Docker кеширует каждый шаг: пока эти файлы не менялись, pnpm install
#    при следующей сборке не повторяется — правки в src собираются за секунды.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/shared ./packages/shared
# tsconfig нужен уже здесь: по нему prisma generate решает, писать импорты с .js или .ts
COPY apps/api/package.json apps/api/prisma7.config.ts apps/api/tsconfig.json apps/api/tsconfig.build.json ./apps/api/
COPY apps/api/prisma ./apps/api/prisma

# api... = api и всё, от чего он зависит (@home/shared).
# Во время установки сами запускаются prepare у shared (сборка в dist)
# и postinstall у api (prisma generate).
RUN pnpm install --frozen-lockfile --filter "api..."

# 2. Код API и сборка в dist
COPY apps/api ./apps/api
RUN pnpm --filter api build

WORKDIR /app/apps/api
ENV NODE_ENV=production
EXPOSE 3001

# При каждом старте: применить новые миграции, потом запустить сервер.
# migrate deploy только применяет готовые миграции из prisma/migrations
# и ничего не спрашивает — в отличие от migrate dev, который для разработки.
CMD ["sh", "-c", "pnpm exec prisma migrate deploy && node dist/main.js"]
