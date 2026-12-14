#!/bin/sh
set -eu
ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
if ! command -v docker >/dev/null 2>&1; then
  printf '%s\n' 'Docker with the Compose v2 plugin is required.' >&2
  exit 1
fi
if [ ! -f "$ROOT/deploy/.env" ]; then
  printf '%s\n' 'Create deploy/.env from deploy/.env.example; follow docs/DEPLOYMENT.md (local/production) and docs/DOCKER-STAGING.md.' >&2
  exit 1
fi
exec docker compose --env-file "$ROOT/deploy/.env" -f "$ROOT/deploy/compose.yaml" "$@"
