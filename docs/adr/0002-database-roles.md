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

Das [lokale Setup](../../README.md#lokales-setup) benötigt drei verschiedene Passwörter. Die [Initialisierung](../../db/init-roles.sql) richtet Rollen und Zugriffsrechte auf Datenbank und Schema vor Alembic ein. Die Initialmigration `initial_character_sheet` vergibt die Leserechte an den bestehenden Spalten einzeln. Neue Spalten und Tabellen benötigen eine ausdrückliche Freigabe. Der BFF wählt die feste Figur über ihre UUID aus. Eine Einschränkung auf einzelne Zeilen ist damit nicht verbunden.

Die PostgreSQL-Instanz ist für Mira reserviert. Der Compose-Dienst und lokale Entwicklungswerkzeuge laufen in einer vertrauenswürdigen Umgebung. Der Uvicorn-Prozess erhält nur das Passwort für die Laufzeitrolle. Wer Zugriff auf Docker oder die lokale Konfigurationsdatei hat, kann auch die administrativen Zugangsdaten einsehen.

Q9b prüft die tatsächlichen Rollen und verweigerte Zugriffe gegen PostgreSQL. [QA/Q10](../../instructions/quality.md) verändert Testdaten über den Migrationszugang und liest sie über den BFF.

## Review-AR1 · Rechte ab LA-K

Der lokale Bootstrap ergänzt DB21 mit eigenem Zugang. Im Betrieb richtet das Infrastruktur-Repo die Rolle je Umgebung gemäß R4d ein. Mira vergibt die Objektrechte in geprüften Migrationen als DB18. DB19 führt Migration und synthetischen Seed getrennt aus und aktiviert für das Zielmodell explizit `mira_owner`. DB20 erhält ausschließlich die benötigten Leserechte. Jeder Aufruf erhält nur seinen eigenen Zugang.

DB21 erhält nur Verbindungsrecht auf `mira`, Zugriff auf die benötigten Paketinformationen und das Recht zur Installation in `compendium`. Keine Eigentümerrolle, kein DDL, kein Zugriff auf `app` oder `homebrew`. Die Datenbank muss Änderungen, Löschungen und spätere Ergänzungen veröffentlichter Stände verhindern. Als Umsetzung bietet sich eine eng begrenzte Installationsfunktion ohne direkte Tabellen-Schreibrechte an.

CT16 prüft gegen isoliertes PostgreSQL R4d/P1–P7 auch mit direktem SQL. Insbesondere müssen ein nachträglicher Eintrag oder Verweis, ein Rollenwechsel und der Import mit DB20 scheitern. Die Prüfung umfasst auch eine neu hinzugefügte, noch nicht freigegebene Spalte. Die [Importfälle](../../specs/compendium/README.md) prüfen die fachliche Wiederholbarkeit getrennt davon.
