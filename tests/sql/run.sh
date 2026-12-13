#!/bin/bash
# Rebuilds a throw-away database and runs schema.sql + tests against it.
set -e
D=$(cd "$(dirname "$0")" && pwd)
cp "$D"/*.sql /tmp/ && cp "$D/../../supabase/schema.sql" /tmp/schema.sql && chmod 644 /tmp/*.sql
su postgres -c "dropdb --if-exists hh_test && createdb hh_test"
su postgres -c "psql -q -v ON_ERROR_STOP=1 -d hh_test -f /tmp/00_supabase_stub.sql -f /tmp/schema.sql" 
for f in "$D"/1*.sql; do
  echo "== $(basename $f)"
  su postgres -c "psql -q -v ON_ERROR_STOP=1 -d hh_test -f /tmp/$(basename $f)" 2>&1 | sed 's/^psql:[^ ]* //'
done
