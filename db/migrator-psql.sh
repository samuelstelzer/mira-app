#!/bin/sh
set -eu
export PGPASSWORD="$MIRA_DB_MIGRATOR_PASSWORD"
exec psql -X -v ON_ERROR_STOP=1 -U mira_migrator -d mira "$@"
