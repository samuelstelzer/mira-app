#!/bin/sh
set -eu

# Vor initdb prüfen, da das Image die Initialisierung nur auf leeren Volumes ausführt.
if [ "$MIRA_DB_PASSWORD" = "$MIRA_DB_MIGRATOR_PASSWORD" ] ||
   [ "$MIRA_DB_PASSWORD" = "$POSTGRES_PASSWORD" ] ||
   [ "$MIRA_DB_MIGRATOR_PASSWORD" = "$POSTGRES_PASSWORD" ]; then
    echo "Drei verschiedene Datenbankpasswörter erforderlich." >&2
    exit 1
fi

exec docker-entrypoint.sh postgres
