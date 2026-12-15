#!/usr/bin/env bash
# Import hour history from the legacy activity_db dump into this system's database.
# Usage: scripts/import-legacy/import.sh <dump-file> <postgres-url>
# Run `npx prisma db push` against the target first (needs level_group + nullable qrCodeId).
# Run once: the "legacy" schema it creates is the guard against a second import.
set -euo pipefail

DUMP="${1:?usage: import.sh <dump-file> <postgres-url>}"
DB="${2:?usage: import.sh <dump-file> <postgres-url>}"
DIR="$(cd "$(dirname "$0")" && pwd)"
URL="${DB%%\?*}" # psql does not understand Prisma's ?schema=public

echo "[import-legacy] START dump=$DUMP"

if [ "$(psql "$URL" -Atc "select count(*) from pg_namespace where nspname='legacy'")" != "0" ]; then
  echo "[import-legacy] ERROR schema \"legacy\" already exists: this database was already imported" >&2
  exit 1
fi

psql "$URL" -v ON_ERROR_STOP=1 -qc 'CREATE SCHEMA legacy'
# import.sql is one transaction, so on failure only the staging schema needs removing
trap 'echo "[import-legacy] ERROR, dropping schema legacy" >&2; psql "$URL" -qc "DROP SCHEMA legacy CASCADE"' ERR

# Restore only the 4 tables we need, renaming public.* to legacy.* on DDL/COPY lines only
# (COPY data rows start with an id, so they are never touched).
pg_restore --no-owner --no-acl --section=pre-data --section=data \
  -t student_tb -t activity_tb -t active_tb -t admin_tb -f - "$DUMP" \
  | sed -E 's/^(CREATE TABLE|COPY|ALTER TABLE ONLY|ALTER TABLE|COMMENT ON COLUMN) public\./\1 legacy./' \
  | psql "$URL" -v ON_ERROR_STOP=1 -q

echo "[import-legacy] legacy tables restored, mapping..."
psql "$URL" -v ON_ERROR_STOP=1 -f "$DIR/import.sql"

echo "[import-legacy] END"
