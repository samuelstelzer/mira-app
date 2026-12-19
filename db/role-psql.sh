#!/bin/sh
set -eu

role=$1
shift
case "$role" in
    mira_app) PGPASSWORD=$MIRA_DB_PASSWORD ;;
    mira_importer) PGPASSWORD=$MIRA_DB_IMPORTER_PASSWORD ;;
    mira_migrator) exec sh /migrator-psql.sh "$@" ;;
    postgres) PGPASSWORD=$POSTGRES_PASSWORD ;;
    *) echo 'Unbekannter Datenbankzugang.' >&2; exit 1 ;;
esac
unset POSTGRES_PASSWORD MIRA_DB_PASSWORD MIRA_DB_IMPORTER_PASSWORD MIRA_DB_MIGRATOR_PASSWORD
export PGPASSWORD
exec psql -X -w -v ON_ERROR_STOP=1 -h 127.0.0.1 -U "$role" -d mira "$@"
