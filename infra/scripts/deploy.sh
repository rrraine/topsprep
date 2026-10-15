#!/usr/bin/env bash
# Rebuilds and restarts the backend stack (API + Judge0 + Caddy) on the production VM.
# Run from the repo root on the VM after pulling the new code:
#
#   cd ~/topsprep && git pull --ff-only && bash infra/scripts/deploy.sh
#
# .github/workflows/deploy.yml runs exactly this after every green CI run on main.
set -euo pipefail

cd "$(dirname "$0")/../.."

compose() {
  docker compose --env-file infra/.env.prod -f infra/docker-compose.prod.yml "$@"
}

echo "==> Deploying $(git rev-parse --short HEAD): $(git log -1 --format=%s)"

echo "==> Building images"
compose build

echo "==> Applying database migrations"
compose run --rm migrate

echo "==> Restarting services"
compose up -d --remove-orphans

echo "==> Pruning old images"
docker image prune -f

echo "==> Waiting for the API to report healthy"
for _ in $(seq 1 30); do
  if curl -fsS https://api.pebble.lorraine.dev/health >/dev/null 2>&1; then
    echo "==> API healthy"
    exit 0
  fi
  sleep 5
done

echo "ERROR: API did not become healthy within 150 s. Check: docker compose ... logs api" >&2
exit 1
