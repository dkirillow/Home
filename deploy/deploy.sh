#!/usr/bin/env bash
# Выкатка Home на VPS. Запускает GitHub Actions по ssh после merge в main
# (ключу в authorized_keys разрешена только эта команда). Можно запустить и руками.
# Делает то же, что раздел «Обновление после merge» в README, плюс проверку /api/health.

# -e: упала команда — стоп; -u: опечатка в имени переменной — ошибка; pipefail: ошибка внутри | не теряется
set -euo pipefail

# Весь код внутри main(): bash прочитает функцию целиком до запуска.
# Скрипт сам себя обновляет через git, и без этого мог бы дочитать уже новую версию файла
main() {

REPO_DIR=/opt/home
BRANCH=main
COMPOSE=(docker compose -f compose.prod.yaml)

# Защита от двух деплоев сразу (например, руками и из Actions): второй сразу выходит
exec 9>/tmp/home-deploy.lock
if ! flock -n 9; then
  echo "Деплой уже идёт, выходим"
  exit 1
fi

echo "==> Код: $BRANCH"
cd "$REPO_DIR"
git fetch --prune origin
git checkout "$BRANCH"
# --ff-only: только перемотка вперёд. Если на сервере кто-то закоммитил руками —
# ошибка, а не тихое слияние. deploy/.env не в Git, его это не трогает.
git merge --ff-only "origin/$BRANCH"
git log --oneline -1

cd "$REPO_DIR/deploy"

# Образы собираем по одному: на 2 ГБ RAM два параллельных build не влезают
echo "==> Сборка api"
"${COMPOSE[@]}" build api
echo "==> Сборка web"
"${COMPOSE[@]}" build web

# up -d пересоздаёт только контейнеры с новым образом; db и caddy не трогает.
# Миграции Prisma применит сам api при старте (prisma migrate deploy в CMD)
echo "==> Запуск"
"${COMPOSE[@]}" up -d
docker image prune -f

# Проверка: api поднялся и видит базу. До 2 минут — миграции на старте бывают небыстрые
DOMAIN=$(grep '^DOMAIN=' .env | cut -d= -f2)
echo "==> Проверка https://$DOMAIN/api/health"
for _ in $(seq 1 24); do
  if curl -fsS "https://$DOMAIN/api/health"; then
    echo
    echo "==> Готово"
    exit 0
  fi
  sleep 5
done

echo "api не ответил за 2 минуты. Последние логи:"
"${COMPOSE[@]}" logs --tail 50 api
exit 1
}

main "$@"
