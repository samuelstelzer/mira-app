#!/bin/sh
set -eu

assert_equal() {
    if [ "$1" != "$2" ]; then
        echo "Erwartet $2, erhalten $1" >&2
        exit 1
    fi
}

query() {
    role=$1
    shift
    sh /role-psql.sh "$role" -qAt -v VERBOSITY=verbose "$@"
}

identity='SELECT current_database(), session_user, current_user'
result=$(query mira_migrator -c "$identity" -c 'SET ROLE mira_owner' -c "$identity")
assert_equal "$result" 'mira|mira_migrator|mira_migrator
mira|mira_migrator|mira_owner'
owner=$(query mira_migrator -c "SELECT rolcanlogin, pg_has_role('mira_owner', 'USAGE'),
    pg_get_userbyid(datdba) FROM pg_roles CROSS JOIN pg_database
    WHERE datname = current_database() AND rolname = 'mira_owner'")
assert_equal "$owner" 'f|f|mira_owner'
echo '02a Rollenwechsel bestanden'

for login in mira_app mira_importer; do
    result=$(query "$login" -c "$identity, pg_has_role('mira_owner', 'MEMBER')")
    assert_equal "$result" "mira|$login|$login|f"
    for sql in 'SET ROLE mira_owner' 'CREATE SCHEMA forbidden' 'CREATE TABLE public.forbidden (id int)' 'CREATE TEMP TABLE forbidden (id int)'; do
        if error=$(query "$login" -c "$sql" 2>&1) || ! echo "$error" | grep -q 'ERROR:  42501:'; then
            echo "$login: Rechtefehler 42501 erwartet für $sql" >&2
            exit 1
        fi
    done
    echo "02b $login bestanden"
done

query postgres -c 'CREATE DATABASE foreign_probe'
for host in 127.0.0.1 /var/run/postgresql; do
    if error=$(query mira_importer -h "$host" -d foreign_probe -c 'SELECT 1' 2>&1) ||
       ! echo "$error" | grep -q 'pg_hba.conf rejects connection'; then
        echo "P7: Ablehnung für foreign_probe über $host erwartet" >&2
        exit 1
    fi
done
echo '02b P7 bestanden'

for login in postgres mira_migrator mira_app mira_importer; do
    names=$(query "$login" -c '\! env | cut -d= -f1 | grep PASSWORD')
    assert_equal "$names" PGPASSWORD
done
echo '02c psql-Umgebung bestanden'
