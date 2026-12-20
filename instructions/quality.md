# E12 · Qualität und Entwicklungsablauf

**QA1 · Gleichheit** Pre-Commit und CI müssen dieselben Lint-, Typ- und Architekturregeln mit denselben Versionen, Pfaden und Optionen ausführen. Definiere die Prüfungen als gemeinsame mise-Tasks. Keine zweite, abweichende Implementierung in YAML. Bei Änderung der Toolkonfiguration auch ohne geänderten Quelltext die betroffenen Prüfungen ausführen. Formatiere oder repariere explizit mit separaten Tasks.

**QA2 · Werkzeugstand** Prüfe vor Installationen die Projekt- und globale mise-Konfiguration sowie installierte Versionen. Hinterlege die Versionswahl zentral, committe Lockfiles und installiere reproduzierbar. Prüfe die Paketwahl nach den persönlichen Abhängigkeitsregeln. Übernimm keine Versionsnummern blind aus einem fremden Projekt.

| ID | Zu realisierender Check | Erwartung |
|---|---|---|
| Q1–Q4 | frontend:check | ESLint inkl. Boundaries, vue-tsc, Prettier im Prüfmodus. Keine unbehandelten Promises oder Non-null Assertions. |
| Q5 | storybook:build | Komponenten und Stories gemeinsam baubar. |
| Q6–Q8 | backend:check | Striktes tsc für eigenen Code, ESLint mit internen und externen Importgrenzen und ausführbaren Gegenproben, Prettier im Prüfmodus. Wegen der Deklarationen für optionale Drizzle-Treiber prüft tsc mit `skipLibCheck` die Deklarationsdateien selbst nicht. |
| K2 | schema:test | Form und synchrone Referenzextraktion über den öffentlichen Paketnamen prüfen. |
| K1, K6 | builder:test | Synthetische Quellen prüfen, Verweisziele auflösen und die gebauten Bytes mit dem festen Beispiel und der unabhängigen Prüfsumme vergleichen. |
| K10 | schema:check, builder:check | Je Paket tsc, ESLint, Importproben und Prettier. Backend und Frontend prüfen die Gegenrichtungen in ihren eigenen Tasks. |
| Q9a | test:unit | Vitest mit Vue Test Utils. Fachregeln und Entscheidungen der Anwendungsfälle ohne Netzwerk und Datenbank prüfen. |
| Q9a-I | `backend:test` | PK1–PK4 mit festem Beispiel und separatem Sollwert, unabhängige Fehlerfälle sowie Installation und Regelkontext mit Fakes am Port. Eigene Metadaten, einfache Datenhülle, indirekte Pflichtziele und mehrdeutige IDs beim Einstieg und bei Verweisen prüfen. |
| Q9b | `test:roles` für DB17–DB21 | Login, Rollenwechsel und verweigerte Zugriffe gegen frisches PostgreSQL prüfen. Die Charakterprüfung läuft separat unter Q9b-C. |
| Q9b-M | `test:migration` | `db:migrate` gegen isoliertes PostgreSQL mit DB19 und aktiver DB18. Modulimport ohne Start, Abbruch bei fremdem Bestand oder unpassendem Journal gemäß L4c. Altbestand ab 0003 einschließlich Paketwahl, Regelsatz, Homebrew und Beziehungen prüfen. Bei Wiederholung alle Zeilen einschließlich `xmin` in Journal, Kompendium, Kontext, Homebrew, Figur und Inventar vergleichen. Rückweg und erneuten Vorwärtslauf isoliert prüfen. CP14a einschließlich derselben Beziehung in zwei Quellfassungen mit direktem SQL prüfen. Eigentum und Spaltenrechte mit DB20 und DB21 einschließlich neuer Testspalte je Tabelle prüfen. |
| Q9b-K | `test:import` und `test:migration` | L4e mit DB19, Wiederholung einschließlich xmin, Konflikt B, unvollständige Auswahl, Fremdschlüssel und Eindeutigkeit. DB20 liest Standard 2024 und GR01 vor und nach B. Pflichtziel außerhalb der Auswahl, falschen Typ und fehlenden Regelsatz abweisen. Kontextrechte mit echten Logins und Prozessende auch bei Fehler prüfen. |
| Q9b-C | `backend:test` und `test:import` | HTTP-Fehler, Schreibversuche und automatischer OpenAPI-Vergleich. Paket C installieren, Seed und Rollback prüfen, dieselbe Figur nach Umbenennung abrufen. Integritätsfehler über Fastify und PostgreSQL mit DB20 abweisen. |
| Q9b-H | `test:import` und `test:migration` | Vor und nach B sowie beim fehlgeschlagenen Glimmer-Seed Schilde und Beziehungen einschließlich Revision und xmin vergleichen. Moonbeam in beiden Ständen und Glimmer nur in B auflösen. Fremde UUID und falschen Typ getrennt abweisen. Abweichungen zwischen JSONB und T6 für Ziel-ID, Beziehungsart und Zieltyp einzeln prüfen. Verwaiste Herkunft samt Hash erhalten. T5/T6, Zwischenstände, Rückweg und Spaltenrechte prüfen. |
| Q9b-I | `test:import` | A → A → Konflikt → B → A als DB21. Vollständigen Bestand und Verweise, Schreibversuche bei Wiederholung und Rollback nach begonnenem Schreiben prüfen. Gewährt ein Gegenstand denselben Zauber zweimal, bleiben beide Schlüssel in `data` erhalten und es entsteht genau eine `grantSpell`-Beziehung. Version A mit unterschiedlichen Prüfsummen in zwei Namensräumen installieren und beide wiederholen. Dabei die Obergrenze von PK1 prüfen. Direkte SQL-Rechte separat in Q9b und Q9b-M prüfen. Über die Installationsfunktion ausschließlich neue Fassungen samt neuer Beziehung unter einem belegten Paketschlüssel abweisen und unter einer neuen Version zulassen. |
| Q10 | `test:e2e` | Gebaute Vue-App mit Playwright über Fastify und PostgreSQL. Je Fall frisches Compose-Projekt und Seed, Abruf und Reload über DB20, unveränderter Bestand. Lokal separat ausführen. CI-Nachweis offen. |
| GM2 | `character:test`, `creature:test`, `mechanics:check` | Reine Berechnungen, Herkunft, Varianten, getrennte Typprüfungen und Paketgrenzen einschließlich Typimporten. Alle drei Tasks laufen in `mise run check`. |
| Q10a | test:stories | Storybook-Szenen mit Playwright gegen lokale Beispieldaten prüfen. |

### QA2a · Testauswahl pro Issue

- **QA2b** Ordne jeder eigenständigen Entscheidung einen gezielten Test an der kleinsten geeigneten öffentlichen Schnittstelle zu. Übernimm vorhandene Nachweise, wenn sie das Verhalten bereits abdecken. Die [Backend-Regeln](../backend/AGENTS.md#test-ownership) und [Frontend-Regeln](../frontend/AGENTS.md#tests-and-stories) legen die Ablage und die passenden Testgrenzen fest.
- **QA2c** Prüfe zusätzlich die Risiken des Zusammenspiels. Ein Fake am Port belegt die Entscheidung des Anwendungsfalls. Erst die echte Datenbank belegt die Abfrage. Für die Abnahme einer App-Funktion bleibt Q10 erforderlich. Wiederhole eine vollständige Fallmatrix nur dort, wo sie ein eigenes Risiko prüft.
- **QA2d** Befolge die [Testanleitung](testing.md). Halte pro Kriterium Testart, beobachtetes Ergebnis und offene Nachweise fest. Übersprungene Fälle bleiben offen, bis der passende Lauf sie tatsächlich ausgeführt hat.

**QA2e · Aktuelle Ausführung** `mise run check` führt Q1–Q8, den Vue-Build, Q9a, Q9a-I sowie K1, K2, K6 und K10 aus. Die typisierten Gegenproben sind Teil von Q6–Q8 und K10. Q9b (`mise run test:roles`, `mise run test:migration` und `mise run test:import`) sowie Q10 und Q10a laufen separat. Die [W03-Fälle](../frontend/e2e/w03/) dienen als Referenz. Die aktive App-Suite liegt unter `frontend/e2e/app.spec.ts`.

**QA3 · Ablaufvorschlag** Lokale Hooks und CI nutzen dieselben Tasks für Q1–Q9. Den genauen Hook-Umfang der zeitintensiven Builds und Integrationstests beim ersten Durchstich messen. Mindestens vollständige Parität bei Lint, Typen und Importgrenzen wahren. Ein gemeinsames check-Ziel und die tatsächlich implementierten Befehle im README dokumentieren. Keine Checks per --no-verify umgehen.

**QA4 · Architekturtests** Verwende kleine isolierte positive und negative Beispiele. Ein erwarteter Fehler muss an der richtigen Regel scheitern. Ein fehlendes Plugin oder ungeklärter Modulpfad ist kein Nachweis. Prüfe bei Vue sowohl @/… als auch relative Pfade, interne Re-Exports und öffentliche Einstiegspunkte. Prüfe die Trennung von Frontend und Backend in beiden Richtungen. Bei transitiven Verboten die zulässigen Teilstrecken und die gesperrte Kante getrennt prüfen. Ergänze die Backend-Schichten bei ihrer Einführung. Bei Regeländerungen auch die Negativbeispiele ausführen.

**QA4b · Lokale Helfer in Backend, Builder und Schema** Die [gemeinsame ESLint-Konfiguration](../eslint-node.mjs) lässt paketintern nur aufgelöste `.ts`-Ziele zu. Prüfe den erlaubten Import eines geprüften Helfers und dessen verbotenen Weiterverweis getrennt. Bei ungeprüften Formaten wie `.mjs` und `.mts` muss bereits der Import des Helfers scheitern.

**QA4a · Einführung der Frontend-Aliasse** Für [FE-401–FE-403](../frontend/AGENTS.md#import-boundaries) gelten folgende Prüfungen bei der Umstellung.

- **QA4a1** Setze in [tsconfig.json](../frontend/tsconfig.json) unter `compilerOptions.paths` die Zuordnung `"@/*": ["./src/*"]`. Aktiviere in [Vite](../frontend/vite.config.ts) `resolve.tsconfigPaths`. Prüfe, dass Vue, Vitest, Storybook und beide [ESLint-Resolver](../frontend/eslint.config.mjs) dieselben Ziele finden. Ein Import aus der App über `@/features/character-sheet` muss gelingen. Ein direkter Zugriff auf ein internes Feature-Modul muss bei beiden Schreibweisen an der Importgrenze scheitern.
- **QA4a2** Leite die Bild-Aliasse und die Freigaben für Vite und Storybook aus [mondwacht.ts](../frontend/mondwacht.ts) ab. Verweise mit exakten Aliasnamen auf die drei absoluten Dateipfade. Erlaube statische Bildimporte in ESLint gezielt für diese Dateien und das zuständige Feature. Prüfe auch das SCSS-Hintergrundbild. Ein Import anderer Beispieldateien aus dem Produktivcode muss gesperrt bleiben.
- **QA4a3** Prüfe aus dem Repo-Root mit `mise run frontend:check`, `mise run test:unit`, `mise run storybook:build`, `mise run frontend:build` und `mise run test:stories`. Kontrolliere die Bilder zusätzlich im gebauten Frontend und in Storybook. Prüfe die breite Ansicht, damit die Ganzkörperillustration sichtbar ist. Die vollständige App-Prüfung mit `mise run test:e2e` separat ausführen.

**QA5 · Iteration** Reproduziere Fehler, starte mit dem kleinsten passenden Test und prüfe danach betroffene Schnittstellen. Bei OpenAPI-Änderungen prüfe im selben Auftrag den BFF und den manuell gepflegten Client gemäß G06-D. Der Schemavergleich zeigt Änderungen am Vertrag. Prüfe das Zusammenspiel mit dem Client über die echte E2E-Strecke. Trenne lokale, CI- und Staging-Ergebnisse im Abschluss. Dokumentiere fehlende Voraussetzungen konkret.

## QA6 · Lokale Entwicklung

Nach dem [lokalen Setup](../README.md#lokales-setup) starten alle Befehle in `dnd/mira-app/`. Für den Abruf in L7 sind L3 bis L6 erforderlich. L8 kann unabhängig davon starten. Dauerhafte Entwicklungsserver gehören weder in `check` noch in Hooks oder CI.

| ID | Befehl | Erwartung |
|---|---|---|
| L3 | `mise run db:up` | PostgreSQL in Compose starten und Bereitschaft abwarten. Eigenständiges Datenbank-Setup. |
| L4a | `mise run db:migrate` | Nur mit dem Migrationszugang aus dem [lokalen Setup](../README.md#lokales-setup) ausführen. |
| L4b | `mise run db:generate` | SQL aus dem Schema erzeugen, prüfen und um Rechte ergänzen. |
| L4d | `import-compendium <Pfad>` | Gebautes Artefakt nach L4a mit eigenem DB21-Zugang separat installieren. |
| L4f | `mise run db:seed-character T02` | Im frischen Projekt mit installiertem Stand C als DB19 vorbereiten. |
| L6 | `mise run backend:dev` | Fastify mit DB20 nach L4f gemäß [README](../README.md). |
| L7 | `mise run frontend:dev` | Vue mit Hot Module Replacement. Der API-Proxy erreicht L6. |
| L8 | `mise run storybook:dev` | Storybook separat mit lokalen Beispieldaten starten. |

**QA6a · Erster Start** Migration und Seed auf leerer isolierter Datenbank prüfen, sobald sie bereitstehen. Ein Neustart darf bestehende Daten nicht überschreiben. Zugangsdaten bleiben bei den jeweiligen Backend-Prozessen und Datenbankwerkzeugen.

**QA6b · Abnahme** Mit LA1 den separaten Backend-Start, das Neuladen und den Weg von Vue über das Backend bis PostgreSQL erneut prüfen. Q9b und Q10 dürfen ausschließlich ihre isolierten Testdaten verändern. Nach erfolgreicher Ausführung die geprüften Befehle ins README übernehmen.
