# A2 · Rollen für die lokale PostgreSQL-Datenbank

Beschlossen am 15.12.2026 für Mira und die isolierten Testdatenbanken.

## Entscheidung

| ID | Rolle | Aufgabe |
|---|---|---|
| DB17 | `postgres` | Initialisiert den Cluster und richtet die Rollen ein. Nur für Administration verwenden. |
| DB18 | `mira_owner` | Besitzt Datenbank und Anwendungsobjekte. Kein direkter Login. |
| DB19 | `mira_migrator` | Meldet sich für Alembic, Seed und die isolierte Testvorbereitung an. PostgreSQL aktiviert in `mira` automatisch `mira_owner`. |
| DB20 | `mira_app` | Liest im BFF die für W03 freigegebenen Spalten. Keine Schreib- oder Schemaänderungen. |

## Folgen

Das [lokale Setup](../../README.md#lokales-setup) benötigt drei verschiedene Passwörter. Die [Initialisierung](../../db/init-roles.sql) richtet Rollen und Zugriffsrechte auf Datenbank und Schema vor Alembic ein. Die Initialmigration `initial_character_sheet` vergibt die Leserechte an den bestehenden Spalten einzeln. Neue Spalten und Tabellen benötigen eine ausdrückliche Freigabe. Der BFF wählt die feste Figur über ihre UUID aus. Eine Einschränkung auf einzelne Zeilen ist damit nicht verbunden.

Die PostgreSQL-Instanz ist für Mira reserviert. Der Compose-Dienst und lokale Entwicklungswerkzeuge laufen in einer vertrauenswürdigen Umgebung. Der Uvicorn-Prozess erhält nur das Passwort für die Laufzeitrolle. Wer Zugriff auf Docker oder die lokale Konfigurationsdatei hat, kann auch die administrativen Zugangsdaten einsehen.

Q9b prüft die tatsächlichen Rollen und verweigerte Zugriffe gegen PostgreSQL. Q10 verändert Testdaten über den Migrationszugang und liest sie über den BFF.
