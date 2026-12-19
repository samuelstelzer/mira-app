# ADR 0002 · DB-A2 · Rollen für die lokale PostgreSQL-Datenbank

Beschlossen am 15.12.2026 für Mira und die isolierten Testdatenbanken. Die Rollentrennung gilt auch nach dem Backendwechsel.

## Entscheidung

| ID | Rolle | Aufgabe |
|---|---|---|
| DB17 | `postgres` | Initialisiert den Cluster und richtet die Rollen ein. Nur für Administration verwenden. |
| DB18 | `mira_owner` | Besitzt Datenbank und Anwendungsobjekte. Kein direkter Login. |
| DB19 | `mira_migrator` | Meldet sich für Migrationen, Seed und die isolierte Testvorbereitung an. In W03 aktiviert PostgreSQL in `mira` automatisch `mira_owner`. |
| DB20 | `mira_app` | Liest im BFF die je Lesevertrag freigegebenen Spalten. Keine Schreib- oder Schemaänderungen. |
| DB21 | `mira_importer` | Ab LA-K eigener Login für `import-compendium`. Liest Paketstände und Prüfsummen und darf ein vollständiges neues Paket atomar installieren. |

## W03 · Lokale Einrichtung

W03 benötigte drei verschiedene Passwörter. Die Initialisierung richtete Rollen und Zugriffsrechte auf Datenbank und Schema vor Alembic ein. Die Initialmigration `initial_character_sheet` vergibt die Leserechte an den bestehenden Spalten einzeln. Neue Spalten und Tabellen benötigen eine ausdrückliche Freigabe. Der BFF wählt die feste Figur über ihre UUID aus. Eine Einschränkung auf einzelne Zeilen ist damit nicht verbunden.

Die PostgreSQL-Instanz ist für Mira reserviert. Der Compose-Dienst und lokale Entwicklungswerkzeuge laufen in einer vertrauenswürdigen Umgebung. Der Uvicorn-Prozess erhält nur das Passwort für die Laufzeitrolle. Wer Zugriff auf Docker oder die lokale Konfigurationsdatei hat, kann auch die administrativen Zugangsdaten einsehen.

Q9b prüft die tatsächlichen Rollen und verweigerte Zugriffe gegen PostgreSQL. [QA/Q10](../../instructions/quality.md) verändert Testdaten über den Migrationszugang und liest sie über den BFF.

## Review-AR1 · Rechte ab LA-K

Das [lokale Setup](../../README.md#lokales-setup) verlangt vier verschiedene Passwörter vor der Initialisierung. Der [Bootstrap](../../db/init-roles.sql) legt DB18–DB21 auf einem leeren Volume an. Die [Verbindungsregeln](../../db/pg_hba.conf) lassen über TCP und Unix-Socket nur DB17 in andere Datenbanken. So gilt P7 auch für nachträglich angelegte Datenbanken. Alle zugelassenen Verbindungen verwenden SCRAM. Der lokale DB-Container benötigt die Zugänge für Initialisierung und Prüfungen. Die einzelnen psql-Prozesse erhalten jeweils nur ihr eigenes Passwort. Q9b prüft diese Grenze mit `mise run test:roles`.

Im Betrieb richtet das Infrastruktur-Repo die Rolle je Umgebung gemäß R4d ein. Mira vergibt die Objektrechte in geprüften Migrationen als DB18. DB19 führt Migration und synthetischen Seed getrennt aus und aktiviert für das Zielmodell explizit `mira_owner`. DB20 erhält ausschließlich die benötigten Leserechte. Jeder Aufruf erhält nur seinen eigenen Zugang.

DB21 erhält nur Verbindungsrecht auf `mira`, Zugriff auf die benötigten Paketinformationen und das Recht zur Installation in `compendium`. Keine Eigentümerrolle, kein DDL, kein Zugriff auf `app` oder `homebrew`. Die Datenbank muss Änderungen, Löschungen und spätere Ergänzungen veröffentlichter Stände verhindern. Die [Migration 0001](../../backend/infrastructure/database/migrations/0001_install_package.sql) gibt DB21 dafür ausschließlich `EXECUTE` auf `compendium.install_package(jsonb)`. Die Funktion läuft als DB18 mit festem Suchpfad und qualifizierten Tabellen. Sie legt zuerst das Paket an. Dessen Primärschlüssel verhindert jeden zweiten Schreibaufruf für denselben Stand. Alle Einträge und Beziehungen erhalten Namensraum und Version aus diesem einen Manifest. Direkte Tabellen-Schreibrechte bleiben gesperrt.

**DB21a · Prüfgrenze** Der [Importer](../../backend/app/import-compendium.ts) prüft Artefaktbytes, Eintragsschemas, Inhalts-Hashes und typisierte Pflichtziele. Für neue Stände vertraut die Datenbank DB21 bei diesen fachlichen Prüfungen. Sie prüft die relationale Zuordnung einschließlich bestehender Identitäten und der übergebenen Verweisziele. Prüfsummenvergleich und Installation laufen in einer Transaktion. Bei identischer Wiederholung genügt die Leseabfrage.

CT16 prüft gegen isoliertes PostgreSQL R4d/P1–P7 auch mit direktem SQL. Insbesondere müssen ein nachträglicher Eintrag oder Verweis, ein Rollenwechsel und der Import mit DB20 scheitern. Die Prüfung umfasst auch eine neu hinzugefügte, noch nicht freigegebene Spalte. Die [Importfälle](../../specs/compendium/README.md) prüfen die fachliche Wiederholbarkeit getrennt davon.
