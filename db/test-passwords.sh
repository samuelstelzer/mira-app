#!/bin/sh
set -eu

# Bei einer Regression darf initdb höchstens ein Wegwerfverzeichnis erreichen.
reject_duplicate() (
    export PGDATA="$(mktemp -d)"
    export "$1=$2"
    output=$(mktemp)
    if timeout -k 1 4 sh /start-postgres.sh >"$output" 2>&1 ||
       [ "$(cat "$output")" != 'Vier verschiedene Datenbankpasswörter erforderlich.' ] ||
       [ -n "$(ls -A "$PGDATA")" ]; then
        echo "Abbruch vor initdb fehlt für $1 und $3" >&2
        exit 1
    fi
)

reject_duplicate MIRA_DB_IMPORTER_PASSWORD "$POSTGRES_PASSWORD" postgres
reject_duplicate MIRA_DB_IMPORTER_PASSWORD "$MIRA_DB_PASSWORD" mira_app
reject_duplicate MIRA_DB_IMPORTER_PASSWORD "$MIRA_DB_MIGRATOR_PASSWORD" mira_migrator
reject_duplicate MIRA_DB_MIGRATOR_PASSWORD "$POSTGRES_PASSWORD" postgres
reject_duplicate MIRA_DB_MIGRATOR_PASSWORD "$MIRA_DB_PASSWORD" mira_app
reject_duplicate MIRA_DB_PASSWORD "$POSTGRES_PASSWORD" postgres
echo '02d Passwortpaare bestanden'
