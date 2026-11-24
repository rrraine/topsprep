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

# Prod and dev share one 29 GB disk, and every API build leaves ~4 GB of cache behind; a full disk
# fails the build ("no space left on device"). Cap the build cache by size (not age, since several
# deploys a day would still fill the disk) so the build has room, while keeping the most recent
# layers so rebuilds stay fast. --max-used-space needs Docker 28+ (the server runs 29).
BUILD_CACHE_MAX=3gb
echo "==> Pruning build cache down to ${BUILD_CACHE_MAX}"
docker builder prune -f --max-used-space "$BUILD_CACHE_MAX"

echo "==> Building images"
# --profile tools also rebuilds the `migrate` image. Without it `compose build` skips that service
# (it only lives in the tools profile) and `compose run migrate` reuses a stale image whose
# migrations folder is out of date, so new migrations silently never apply ("No pending
# migrations") while the new API code already expects them.
compose --profile tools build

echo "==> Applying database migrations"
compose run --rm migrate

echo "==> Restarting services"
compose up -d --remove-orphans

echo "==> Pruning old images"
docker image prune -f
docker builder prune -f --max-used-space "$BUILD_CACHE_MAX"
df -h / | tail -1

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
