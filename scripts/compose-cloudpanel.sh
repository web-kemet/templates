#!/bin/sh
set -eu
ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
if ! command -v docker >/dev/null 2>&1; then
  printf '%s\n' 'Docker with the Compose v2 plugin is required. Do not install it on the paused VPS without backup/rollback approval.' >&2
  exit 1
fi
if [ ! -f "$ROOT/deploy/.env" ]; then
  printf '%s\n' 'Create private deploy/.env from deploy/.env.example; follow docs/CLOUDPANEL-STAGING.md.' >&2
  exit 1
fi
# A single entrypoint: merging the dedicated-host stack would reintroduce Caddy.
exec docker compose --env-file "$ROOT/deploy/.env" -f "$ROOT/deploy/compose.cloudpanel.yaml" "$@"
