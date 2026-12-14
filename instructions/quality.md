# E12 · Qualität und Entwicklungsablauf

**QA1 · Gleichheit** Pre-Commit und CI müssen dieselben Lint-, Typ- und Architekturregeln mit denselben Versionen, Pfaden und Optionen ausführen. Definiere die Prüfungen als gemeinsame mise-Tasks. Keine zweite, abweichende Implementierung in YAML. Bei Änderung der Toolkonfiguration auch ohne geänderten Quelltext die betroffenen Prüfungen ausführen. Formatiere oder repariere explizit mit separaten Tasks.

**QA2 · Werkzeugstand** Prüfe vor Installationen die Projekt- und globale mise-Konfiguration sowie installierte Versionen. Hinterlege die Versionswahl zentral, committe Lockfiles und installiere reproduzierbar. Prüfe die Paketwahl nach den persönlichen Abhängigkeitsregeln. Übernimm keine Versionsnummern blind aus einem fremden Projekt.

| ID | Zu realisierender Check | Erwartung |
|---|---|---|
| Q1–Q4 | frontend:check | ESLint inkl. Boundaries, vue-tsc, Prettier im Prüfmodus. Keine unbehandelten Promises oder Non-null Assertions. |
| Q5 | storybook:build | Komponenten und Stories gemeinsam baubar. |
| Q6–Q8 | bff:check | Ruff check und format --check, mypy und Import Linter. |
| Q9a | test:unit | Vitest mit Vue Test Utils und pytest. Fachregeln und Entscheidungen der Anwendungsfälle ohne Netzwerk und Datenbank prüfen. |
| Q9b | test:integration | API, Migrationen und Persistenz gegen isoliertes PostgreSQL. |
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

**QA5 · Iteration** Reproduziere Fehler, starte mit dem kleinsten passenden Test und prüfe danach betroffene Schnittstellen, insbesondere OpenAPI und generierten Client. Trenne lokale, CI- und Staging-Ergebnisse im Abschluss. Dokumentiere fehlende Voraussetzungen konkret.
