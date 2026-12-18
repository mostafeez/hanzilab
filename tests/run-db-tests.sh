#!/bin/sh
# Runs every migration and database test on a throwaway local Postgres database. Usage: sh tests/run-db-tests.sh  (run as a user that can `psql` as postgres)
set -e
DIR="$(cd "$(dirname "$0")/.." && pwd)"
PSQL="psql -q -d hl"
psql -q -d postgres -c 'drop database if exists hl' -c 'create database hl'
$PSQL -v ON_ERROR_STOP=1 -f "$DIR/tests/stub_auth.sql" $(for f in "$DIR"/supabase/migrations/*.sql; do printf -- "-f %s " "$f"; done)
for t in rls rls2 rls3 rls4 rls5 rls6 rls7 rls8 rls9 rls10; do
  out=$($PSQL -f "$DIR/tests/$t.sql" 2>&1 | grep -E "PASS|FAIL|ERROR" | sed 's/NOTICE:  //;s/^psql:[^ ]* //' || true)
  echo "== $t: $(echo "$out" | grep -c PASS) passed"; echo "$out" | grep -E "FAIL|ERROR" || true
done
