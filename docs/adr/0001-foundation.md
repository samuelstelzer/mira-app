# ADR 0001 · App, Regeln und Betrieb

Stand 19.12.2026. Beschlossene Grundlage für Mira. Der [Prototyp W03](../../specs/2026-12-14_W03_character-play-view.md) lief mit Vue, FastAPI und PostgreSQL. Die folgenden Entscheidungen beschreiben das Ziel. Der [Entwicklungsplan](../../ROADMAP.md) ordnet die Übergänge ein.

## Entscheidungsübersicht

| ADR | Geltung | Gegenstand |
|---|---|---|
| [0002](0002-database-roles.md) | W03 und folgende | Administration, Migration und Laufzeitrechte |
| [0003](0003-workspace.md) | Zielarchitektur | App-Monorepo und pnpm-Workspace |
| [0004](0004-backend.md) | Zielarchitektur | Fastify, Drizzle und serverseitige Verantwortung |
| [0005](0005-compendium.md) | Ab LA-K | Kompendium, Schemas und Paketbau |
| [0006](0006-persistence.md) | Ab LA-K | PostgreSQL, Regelkontext und Dokumentgrenzen |
| [0007](0007-mechanics.md) | Ab LA1 | Regelkern und nachvollziehbare Berechnung |
| [0008](0008-character-read.md) | Ab LA1 | Lesevertrag, Bilder, Vue und Feature-Grenzen |
| [0009](0009-app-versioning.md) | Vor dem ersten Staging | Produktversion, Veröffentlichung und Kriterien für 1.0.0 |

## Entscheidungen

- **E9 · Name** Der Arbeitstitel der App ist **Mira**. Das Repository heißt `mira-app`, der lokale Projektpfad lautet `dnd/mira-app/`. Das lokale Compose-Projekt heißt `mira-app-local`. Mondwacht bezeichnet die Designstudie, Mira Thalwind die synthetische Beispielfigur.

- **G05 · Erster UI-Entwurf** [Mondwacht](../../examples/mondwacht/README.md) ist die bestätigte Gestaltungsgrundlage für mobile Vollbildansicht und breites Browserlayout. Die Variante G05-A1 liefert Serifenschrift, entsättigtes Dunkelblau, dezentes Gold und Türkis. Der helle Modus kombiniert einen warmen, hellen Verlauf mit grünen Akzenten. Rüstung, Initiative und Bewegung bilden wie bei Variante G05-A2 eine Gruppe. Die Attributwerte stehen wie bei Variante G05-B1 in Ovalen unter den Modifikatoren. Porträt und Ganzkörperbild haben getrennte Plätze. Die Bilder und synthetischen Inhalte werden in Storyboards und Storybook weiterverwendet. Details bleiben anpassbar. Die neun Entwurfsseiten ändern den MVP-Umfang nicht.

- **G04 · BFF** Die BFF-Aufgaben bleiben in einem modularen Backend. W03 verwendete FastAPI und Uvicorn. Für das TypeScript-Backend gilt [ADR 0004](0004-backend.md).

- **G03 · Sprachstandard** Beim ersten Öffnen die primäre Browsersprache verwenden. Englisch einschließlich regionaler Varianten ergibt Englisch, Deutsch und alle übrigen Sprachen ergeben Deutsch. Der sichtbare Sprachwechsel betrifft die Oberfläche. Namen und Freitext bleiben unverändert.

- **ADR-RS1–ADR-RS2** Das App-Monorepo bündelt Frontend, Backend, Mechanics, Kompendium, E2E und Dokumentation gemäß [ADR 0003](0003-workspace.md). Private Spielunterlagen und das projektübergreifende Infrastruktur-Repository bleiben getrennt.
- **E6a–E6g** TypeScript, Vue 3, Vite, Vue Router, Pinia, Pinia Colada und Vue I18n. Storybook ist verbindlich. Das Ziel für das Backend ist Node.js mit TypeScript, Fastify, Drizzle und PostgreSQL. Ein BFF mit Fachmodulen hält Laufzeit und Deployment überschaubar.
- **E6h · UI und Themes** Reka UI liefert ungestaltete Vue-Komponenten für interaktive Bedienelemente. So können wir Tastatur- und Fokusverhalten wiederverwenden und das Mondwacht-Design selbst gestalten. Dart Sass übersetzt unser SCSS. App und Storybook laden dasselbe [globale Theme](../../frontend/src/app/theme.scss). CSS-Variablen steuern die Modi `dark` und `light` zur Laufzeit. Komponentenspezifische Regeln bleiben im jeweiligen Vue-Baustein. Für Layouts verwenden wir CSS Grid und Flexbox. Wir pflegen die Gestaltung selbst und prüfen die Bedienung in beiden Modi.
- **G06-D · Manueller API-Client** OpenAPI bleibt der verbindliche Vertrag des BFF. Wir pflegen TypeScript-DTOs und typisierte HTTP-Funktionen auf Basis der nativen Fetch API selbst. Wir verzichten auf externe und selbst entwickelte Client-Generatoren. Adapter in der App übersetzen Antworten und technische Fehler für die Ports der Features. Die Features verantworten ihre Fachtypen, Query-Fabriken und fachliche Fehlerbehandlung.
  **Folgen** Der Typecheck allein erkennt keine Abweichung vom BFF. Ein automatisierter Schemavergleich macht Vertragsänderungen sichtbar. Bei Änderungen prüfen wir im selben Auftrag beide Seiten und passen betroffene DTOs, Aufrufe und Tests an. Kritische Antwortfelder prüfen wir bei Bedarf zur Laufzeit. Eine Neubewertung lohnt sich bei konkret beobachtetem Wartungsaufwand.
- **E12** Strikte Importgrenzen einschließlich öffentlicher Schnittstellen. ESLint Boundaries prüft [Vue](../../frontend/AGENTS.md) und [Backend](../../backend/AGENTS.md). Im TypeScript-Backend prüfen Architekturtests die Schichtgrenzen. [Prüfungen](../../instructions/quality.md) lokal und in CI. Die vier Backend-Schichten API, Application, Domain und Infrastructure sind bestätigt.
  **Präzisierung vom 15.12.2026** Die Schichten bestimmen Abhängigkeiten. Module benennen ihren fachlichen Begriff, Anwendungsfall oder Adapter. Eigenständige Entscheidungen müssen isoliert prüfbar und geprüft sein. Integrationstests belegen zusätzlich das Zusammenspiel mit den echten Abhängigkeiten. Die [Testanleitung](../../instructions/testing.md) und die Regeln des jeweiligen Teilprojekts konkretisieren diese Aufteilung.
- **E5a–E5c** Installierbare PWA. Bereits geladene Charaktere für den Spielbetrieb lokal verfügbar halten. Automatisch speichern und beim Öffnen sowie nach Wiederverbindung synchronisieren. Echtzeit zwischen Geräten später. IndexedDB vorgesehen, konkrete Bibliothek offen.
- **E8b–E8d** Freigabeliste für E-Mail-Adressen, Passwort und serverseitige Sessions. Frontend und /api auf demselben Origin. Mit sicherem Session-Cookie, CSRF-Schutz, serverseitiger Autorisierung und sauber getrennten Benutzer-Caches planen. Später zusätzliche Login-Verfahren einschließlich Discord. Keine Django-Abhängigkeit.
- **E4a–E4h** Getrennte Daten für allgemeine Regeln, Kampagnen und persönlichen Inhalt. Später Kampagnenvorgaben mit individuellen Overrides. Zur Laufzeit im MVP nur System- und persönliche Daten. Die Regelpakete enthalten weder Nutzerkonten noch aktuellen Spielstand.
- **E7** Zusätzlicher Hetzner Cloud Server, Docker Compose, Caddy, Staging und Produktion auf einem VPS. OpenTofu für Cloud-Ressourcen, Ansible für Serverzustand. GitHub Actions für CI/CD. Frühe reale E2E-Integration. Neues Hosting kann Kosten verursachen. Die konkrete Bestellung ist separat zu autorisieren.

Die [Übersicht der Spezifikationen](../../specs/README.md) beschreibt die fachlichen Grenzen von F01 und die offenen Fragen.
