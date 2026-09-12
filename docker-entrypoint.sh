#!/bin/sh
# Bridges PB_SUPERUSER_EMAIL_FILE/PB_SUPERUSER_PASSWORD_FILE secrets into an idempotent
# `pocketbase superuser upsert` before serving. Mirrors flat-mate's pb/docker-entrypoint.sh
# and hetzner-deployment's scripts/couchdb-entrypoint.sh secret-file-bridging pattern —
# those two env vars are set by hetzner-deployment/compose/careshift.yml, pointing at
# Docker secret mount paths.
set -e

if [ -n "${PB_SUPERUSER_EMAIL_FILE:-}" ] && [ -n "${PB_SUPERUSER_PASSWORD_FILE:-}" ] \
   && [ -f "$PB_SUPERUSER_EMAIL_FILE" ] && [ -f "$PB_SUPERUSER_PASSWORD_FILE" ]; then
  PB_SUPERUSER_EMAIL=$(cat "$PB_SUPERUSER_EMAIL_FILE")
  PB_SUPERUSER_PASSWORD=$(cat "$PB_SUPERUSER_PASSWORD_FILE")
  ./pocketbase superuser upsert "$PB_SUPERUSER_EMAIL" "$PB_SUPERUSER_PASSWORD"
fi

exec ./pocketbase serve --http=0.0.0.0:8090
