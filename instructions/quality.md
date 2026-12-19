# E12 · Qualität und Entwicklungsablauf

**QA1 · Gleichheit** Pre-Commit und CI müssen dieselben Lint-, Typ- und Architekturregeln mit denselben Versionen, Pfaden und Optionen ausführen. Definiere die Prüfungen als gemeinsame mise-Tasks. Keine zweite, abweichende Implementierung in YAML. Bei Änderung der Toolkonfiguration auch ohne geänderten Quelltext die betroffenen Prüfungen ausführen. Formatiere oder repariere explizit mit separaten Tasks.

**QA2 · Werkzeugstand** Prüfe vor Installationen die Projekt- und globale mise-Konfiguration sowie installierte Versionen. Hinterlege die Versionswahl zentral, committe Lockfiles und installiere reproduzierbar. Prüfe die Paketwahl nach den persönlichen Abhängigkeitsregeln. Übernimm keine Versionsnummern blind aus einem fremden Projekt.

| ID | Zu realisierender Check | Erwartung |
|---|---|---|
| Q1–Q4 | frontend:check | ESLint inkl. Boundaries, vue-tsc, Prettier im Prüfmodus. Keine unbehandelten Promises oder Non-null Assertions. |
| Q5 | storybook:build | Komponenten und Stories gemeinsam baubar. |
| Q6–Q8 | bff:check | Ruff check und format --check, mypy und Import Linter. |
| Q9a | test:unit | Vitest mit Vue Test Utils und pytest. Fachregeln und Entscheidungen der Anwendungsfälle ohne Netzwerk und Datenbank prüfen. |
| Q9b | test:integration | OpenAPI-Schema automatisch mit dem Referenzstand vergleichen. API-Antworten, Migrationen und Persistenz gegen isoliertes PostgreSQL prüfen. |
| Q10 | test:e2e | Playwright über Frontend und BFF bis zur DB. Separat lokal ausführbar und in CI. |
| Q10a | test:stories | Storybook-Szenen mit Playwright gegen lokale Beispieldaten prüfen. |

### QA2a · Testauswahl pro Issue

- **QA2b** Ordne jeder eigenständigen Entscheidung einen gezielten Test an der kleinsten geeigneten öffentlichen Schnittstelle zu. Übernimm vorhandene Nachweise, wenn sie das Verhalten bereits abdecken. Die [BFF-Regeln](../bff/AGENTS.md#test-ownership) und [Frontend-Regeln](../frontend/AGENTS.md#tests-and-stories) legen die Ablage und die passenden Testgrenzen fest.
- **QA2c** Prüfe zusätzlich die Risiken des Zusammenspiels. Ein Fake am Port belegt die Entscheidung des Anwendungsfalls. Erst die echte Datenbank belegt die Abfrage. Für die Abnahme einer App-Funktion bleibt Q10 erforderlich. Wiederhole eine vollständige Fallmatrix nur dort, wo sie ein eigenes Risiko prüft.
- **QA2d** Befolge die [Testanleitung](testing.md). Halte pro Kriterium Testart, beobachtetes Ergebnis und offene Nachweise fest. Übersprungene Fälle bleiben offen, bis der passende Lauf sie tatsächlich ausgeführt hat.

**QA2e · Aktuelle Ausführung** Beide BFF-Läufe sammeln die pytest-Suite. Q9a überspringt die geschützten Datenbankfälle. Q9b aktiviert sie mit einer isolierten Datenbank und führt auch die datenbankfreien Prüfungen aus. Die Ordner allein steuern die Auswahl nicht. Prüfe bei Änderungen an der Zuordnung beide Läufe.

**QA3 · Ablaufvorschlag** Lokale Hooks und CI nutzen dieselben Tasks für Q1–Q9. Den genauen Hook-Umfang der zeitintensiven Builds und Integrationstests beim ersten Durchstich messen. Mindestens vollständige Parität bei Lint, Typen und Importgrenzen wahren. Ein gemeinsames check-Ziel und die tatsächlich implementierten Befehle im README dokumentieren. Keine Checks per --no-verify umgehen.

**QA4 · Architekturtests** Verwende kleine isolierte positive und negative Beispiele. Ein erwarteter Fehler muss an der richtigen Regel scheitern. Ein fehlendes Plugin oder ungeklärter Modulpfad ist kein Nachweis. Prüfe bei Vue sowohl @/… als auch relative Pfade, interne Re-Exports und öffentliche Einstiegspunkte. Prüfe bei Python die Richtung zwischen Fachlogik und Adaptern. Bei Regeländerungen auch die Negativbeispiele ausführen.

**QA4a · Einführung der Frontend-Aliasse** Für [FE4a–FE4c](../frontend/AGENTS.md#import-boundaries) gelten folgende Prüfungen bei der Umstellung.

- **QA4a1** Setze in [tsconfig.json](../frontend/tsconfig.json) unter `compilerOptions.paths` die Zuordnung `"@/*": ["./src/*"]`. Aktiviere in [Vite](../frontend/vite.config.ts) `resolve.tsconfigPaths`. Prüfe, dass Vue, Vitest, Storybook und beide [ESLint-Resolver](../frontend/eslint.config.mjs) dieselben Ziele finden. Ein Import aus der App über `@/features/character-sheet` muss gelingen. Ein direkter Zugriff auf ein internes Feature-Modul muss bei beiden Schreibweisen an der Importgrenze scheitern.
- **QA4a2** Leite die Bild-Aliasse und die Freigaben für Vite und Storybook aus [mondwacht.ts](../frontend/mondwacht.ts) ab. Verweise mit exakten Aliasnamen auf die drei absoluten Dateipfade. Erlaube statische Bildimporte in ESLint gezielt für diese Dateien und das zuständige Feature. Prüfe auch das SCSS-Hintergrundbild. Ein Import anderer Beispieldateien aus dem Produktivcode muss gesperrt bleiben.
- **QA4a3** Prüfe aus dem Repo-Root mit `mise run frontend:check`, `mise run test:unit`, `mise run storybook:build`, `mise run test:stories` und `mise run test:e2e`. Kontrolliere die Bilder zusätzlich im gebauten Frontend und in Storybook. Prüfe die breite Ansicht, damit die Ganzkörperillustration sichtbar ist.

**QA5 · Iteration** Reproduziere Fehler, starte mit dem kleinsten passenden Test und prüfe danach betroffene Schnittstellen. Bei OpenAPI-Änderungen prüfe im selben Auftrag den BFF und den manuell gepflegten Client gemäß G06-D. Der Schemavergleich zeigt Änderungen am Vertrag. Prüfe das Zusammenspiel mit dem Client über die echte E2E-Strecke. Trenne lokale, CI- und Staging-Ergebnisse im Abschluss. Dokumentiere fehlende Voraussetzungen konkret.

## QA6 · Lokale Entwicklung

Nach dem [lokalen Setup](../README.md#lokales-setup) starten alle Befehle in `dnd/mira-app/`. Die beiden Entwicklungsserver laufen unabhängig in eigenen Terminals und lassen sich einzeln neu starten.

| ID | Befehl | Erwartung | Stand |
|---|---|---|---|
| L3 | `mise run db:up` | PostgreSQL in Compose starten und Bereitschaft abwarten. | Lokal geprüft |
| L6 | `mise run bff:dev` | FastAPI über uv und Uvicorn mit automatischem Neuladen starten. Der BFF verwendet die lokale Entwicklungsdatenbank. | Lokal geprüft |
| L7 | `mise run frontend:dev` | Vue über pnpm und Vite mit Hot Module Replacement starten. Vite leitet Anfragen unter `/api` an den lokalen BFF weiter. | Lokal geprüft |
| L8 | `mise run storybook:dev` | Storybook separat mit lokalen Beispieldaten starten. Dafür werden weder BFF noch Datenbank benötigt. | Lokal geprüft |

**QA6a · Erster Start** Für W03 müssen Migration und Laden der synthetischen Testfigur auch auf einer leeren Entwicklungsdatenbank reproduzierbar sein. Ein Neustart der Entwicklungsserver darf den vorhandenen Spielstand nicht überschreiben. Zugangsdaten der Datenbank bleiben beim BFF und den Datenbankwerkzeugen.

**QA6b · Abnahme** Eine Änderung an der Vue-Ansicht wird im Browser ohne manuellen Serverneustart sichtbar. Nach einer Änderung am BFF liefert der nächste Abruf die aktualisierte Antwort. Die App liest über den lokalen BFF aus PostgreSQL. Die automatisierten Tests Q9b und Q10 verändern ausschließlich ihre isolierten Testdaten. Die dauerhaft laufenden Entwicklungsserver gehören nicht in `check`, Pre-Commit oder CI. Nach erfolgreicher Ausführung die geprüften Befehle ins README übernehmen.
