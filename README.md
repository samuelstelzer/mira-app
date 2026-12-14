# Mira

Mobile Charakterverwaltung für private D&D-Gruppen. Spieler können ihren Papiercharakter übernehmen, ihn online sichern und am Tisch auch bei Verbindungsabbrüchen weiterspielen.

**Stand 14.12.2026** · [W02](docs/delivery.md) ist lokal geprüft. Die erste durchgehende Ansicht und die [geplanten lokalen Entwicklungsbefehle](instructions/quality.md#qa6--lokale-entwicklung) folgen in W03. Der vorgesehene Repository-Name auf dem Remote ist `mira-app`.

## Lokales Setup

Führe die Befehle in `dnd/app/` aus. Voraussetzung sind mise und Docker Desktop mit laufender Linux-Engine und Compose. Die [mise-Konfiguration](mise.toml) legt Node, pnpm, Python und uv für dieses Projekt fest.

| ID | Schritt |
|---|---|
| L1 | Nach Prüfung der Konfiguration einmal `mise trust mise.toml`, dann `mise install` ausführen. Einzelbefehle wie `mise exec -- pnpm --version` verwenden die Projektversionen. |
| L1a | `mise run setup` installiert aus beiden Lockfiles in `frontend/node_modules` und `bff/.venv`. uv verwendet den Python-Interpreter aus mise. |
| L2 | Für eine dauerhafte lokale Datenbank [die Vorlage](.env.example) als `.env` anlegen und ein eigenes `DND_DB_PASSWORD` setzen. Alternativ die Variablen in der Shell setzen. Das Passwort beim nächsten Start beibehalten. |
| L3 | `mise run db:up` startet PostgreSQL auf `127.0.0.1:55432` und wartet auf Bereitschaft. `DND_DB_PORT` überschreibt den Port. |
| L4 | `mise run db:check` fragt Datenbankname und Version im Container ab. |
| L5 | `mise run db:down` stoppt das Compose-Projekt. Das Datenvolume bleibt erhalten. |

## Projektübersicht

| ID | Einstieg | Wofür |
|---|---|---|
| D1 | [Produkt und Abnahme](docs/product.md) | Nutzer, Umfang, Beispielszenarien und spätere Ausbaustufen |
| D2 | [Architekturentscheidungen](docs/adr/0001-foundation.md) | Stack, Verantwortlichkeiten und offene Entscheidungen |
| D3 | [Entwicklungsplan](docs/delivery.md) | Erster Durchstich, Infrastruktur und Regelpaket |
| D4 | [Glossar](docs/glossary.md) | Einheitliche Begriffe |
| D5 | [Agentenregeln](AGENTS.md) | Arbeitsweise und technische Anweisungen |
| D6 | [Mondwacht](examples/mondwacht/README.md) | Bestätigter Erstentwurf G05, Storyboards, Illustrationen und synthetische Beispielwerte |
| D7 | [Testanleitung](instructions/testing.md) und [Prüfmatrix](instructions/quality.md) | Testfälle auswählen, schreiben, prüfen und ausführen |

**Festgelegt**, **Vorschlag** und **Offen** unterscheiden Nutzerentscheidungen, Arbeitshypothesen und ausstehende Entscheidungen. Die Referenz-IDs gelten innerhalb ihres Themenbereichs.
