# ADR 0002 · DB-A2 · Rollen für die lokale PostgreSQL-Datenbank

Beschlossen am 15.12.2026 für Mira und die isolierten Testdatenbanken. Die Rollentrennung gilt auch nach dem Backendwechsel.

## Entscheidung

| ID | Rolle | Aufgabe |
|---|---|---|
| DB17 | `postgres` | Initialisiert den Cluster und richtet die Rollen ein. Nur für Administration verwenden. |
| DB18 | `mira_owner` | Besitzt Datenbank und Anwendungsobjekte. Kein direkter Login. |
| DB19 | `mira_migrator` | Meldet sich für Migrationen, Seed und die isolierte Testvorbereitung an. PostgreSQL aktiviert in `mira` automatisch `mira_owner`. |
| DB20 | `mira_app` | Liest im BFF die für W03 freigegebenen Spalten. Keine Schreib- oder Schemaänderungen. |

## W03 · Lokale Einrichtung

Das [lokale Setup](../../README.md#lokales-setup) benötigt drei verschiedene Passwörter. Die [Initialisierung](../../db/init-roles.sql) richtet Rollen und Zugriffsrechte auf Datenbank und Schema vor Alembic ein. Die Initialmigration `initial_character_sheet` vergibt die Leserechte an den bestehenden Spalten einzeln. Neue Spalten und Tabellen benötigen eine ausdrückliche Freigabe. Der BFF wählt die feste Figur über ihre UUID aus. Eine Einschränkung auf einzelne Zeilen ist damit nicht verbunden.

Die PostgreSQL-Instanz ist für Mira reserviert. Der Compose-Dienst und lokale Entwicklungswerkzeuge laufen in einer vertrauenswürdigen Umgebung. Der Uvicorn-Prozess erhält nur das Passwort für die Laufzeitrolle. Wer Zugriff auf Docker oder die lokale Konfigurationsdatei hat, kann auch die administrativen Zugangsdaten einsehen.

Q9b prüft die tatsächlichen Rollen und verweigerte Zugriffe gegen PostgreSQL. [QA/Q10](../../instructions/quality.md) verändert Testdaten über den Migrationszugang und liest sie über den BFF.

## Übergang zum TypeScript-Backend

Das [TypeScript-Backend](0004-backend.md) übernimmt die Rollen und W03-Spaltenrechte. Drizzle Kit erzeugt SQL. Die Berechtigungen bleiben expliziter Bestandteil der geprüften Migration. Migration und Seed nutzen getrennte Aufrufe außerhalb des Anwendungspools. Der Node-Prozess für das Backend erhält nur den Laufzeitzugang. Die Integrationstests prüfen gewährte und verweigerte Rechte einschließlich einer neu hinzugefügten Spalte.

Ab [LA-K](../../specs/compendium/README.md) richtet die Migration die drei Schemas aus [ADR 0006](0006-persistence.md) ein. Der Paketimport läuft getrennt vom Anwendungsstart. Die Schreibberechtigung für den Import gehört außerhalb von `mira_app`. Das konkrete Rechteprofil des Importers ist noch festzulegen. CT16 prüft den Import und die Leserechte gegen isoliertes PostgreSQL.
