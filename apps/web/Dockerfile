# Образ web (Next.js). Собирается из КОРНЯ репозитория:
#   docker build -f apps/web/Dockerfile .

FROM node:24-slim

RUN npm install -g pnpm@12.9.1

WORKDIR /app

# 1. Зависимости (кешируются, пока не менялись package.json и lockfile)
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/shared ./packages/shared
COPY apps/web/package.json ./apps/web/
RUN pnpm install --frozen-lockfile --filter "web..."

# 2. Код и сборка.
# API_URL зашивается в rewrites при сборке. На сервере /api перехватывает Caddy
# и отправляет прямо в api, так что это запасной путь внутри docker-сети.
COPY apps/web ./apps/web
ARG API_URL=http://api:3001
ENV API_URL=$API_URL
ENV NEXT_TELEMETRY_DISABLED=1
RUN pnpm --filter web build

WORKDIR /app/apps/web
ENV NODE_ENV=production
EXPOSE 3000
CMD ["pnpm", "start"]
