#!/usr/bin/env bash
# Rebuilds and restarts a backend stack on the VM. Run from the repo root after pulling:
#
#   cd ~/topsprep && git pull --ff-only && bash infra/scripts/deploy.sh          # prod (main)
#   cd ~/topsprep-dev && git pull --ff-only && bash infra/scripts/deploy.sh dev  # dev (development)
#
# .github/workflows/deploy.yml runs exactly this after every green CI run on main / development.
set -euo pipefail

cd "$(dirname "$0")/../.."

case "${1:-prod}" in
  prod)
    env_file=infra/.env.prod
    compose_file=infra/docker-compose.prod.yml
    health_url=https://api.pebble.lorraine.dev/health
    ;;
  dev)
    env_file=infra/.env.dev
    compose_file=infra/docker-compose.dev.yml
    health_url=https://api.dev.pebble.lorraine.dev/health
    ;;
  *)
    echo "Usage: $0 [prod|dev]" >&2
    exit 1
    ;;
esac

compose() {
  docker compose --env-file "$env_file" -f "$compose_file" "$@"
}

echo "==> Deploying ${1:-prod} at $(git rev-parse --short HEAD): $(git log -1 --format=%s)"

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
  if curl -fsS "$health_url" >/dev/null 2>&1; then
    echo "==> API healthy"
    exit 0
  fi
  sleep 5
done

echo "ERROR: API did not become healthy within 150 s. Check: docker compose ... logs" >&2
exit 1
