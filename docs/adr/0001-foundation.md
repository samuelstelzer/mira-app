# ADR 0001 · App, Regeln und Betrieb

Stand 15.12.2026. Beschlossene Grundlage mit separat gekennzeichneten offenen Punkten. Die App soll in Solo-Entwicklung wartbar bleiben und auf der beruflichen Erfahrung mit Vue und FastAPI aufbauen.

## Entscheidungen

- **E9 · Name** Der Arbeitstitel der App ist **Mira**. Für das Remote-Repository ist `mira-app` vorgesehen. Der lokale Projektpfad bleibt `dnd/app/`. Mondwacht bezeichnet die Designstudie, Mira Thalwind die synthetische Beispielfigur.

- **E9 / G05 · Erster UI-Entwurf** [Mondwacht](../../examples/mondwacht/README.md) ist die bestätigte Gestaltungsgrundlage für mobile Vollbildansicht und breites Browserlayout. A1 liefert Serifenschrift, entsättigtes Dunkelblau, dezentes Gold und Türkis. Der helle Modus kombiniert einen warmen, hellen Verlauf mit grünen Akzenten. Rüstung, Initiative und Bewegung bilden wie bei A2 eine Gruppe. Die Attributwerte stehen wie bei B1 in Ovalen unter den Modifikatoren. Porträt und Ganzkörperbild haben getrennte Plätze. Die Bilder und synthetischen Inhalte werden in Storyboards und Storybook weiterverwendet. Details bleiben anpassbar. Die neun Entwurfsseiten ändern den MVP-Umfang nicht.

- **G04 · BFF** Uvicorn startet FastAPI. HTTPX ist für die API-Tests als Entwicklungsabhängigkeit freigegeben. Die aufgelösten Versionen stehen in [uv.lock](../../bff/uv.lock).

- **G03 · Sprachstandard** Beim ersten Öffnen die primäre Browsersprache verwenden. Englisch einschließlich regionaler Varianten ergibt Englisch, Deutsch und alle übrigen Sprachen ergeben Deutsch. Der sichtbare Sprachwechsel betrifft die Oberfläche. Namen und Freitext bleiben unverändert.

- **RS1–RS2** Der Ordner dnd gruppiert eigenständige Projekte. app ist ein Monorepo für frontend, bff, e2e und Projektdokumentation. rules wird separat gepflegt. Private Spielunterlagen bleiben daneben. Das projektübergreifende infrastructure-Repo liegt neben dnd. Weitere APIs erst bei konkretem Bedarf.
- **E6a–E6g** TypeScript, Vue 3, Vite, Vue Router, Pinia, Pinia Colada und Vue I18n. Storybook ist verbindlich. Python, FastAPI, Pydantic, SQLAlchemy, Alembic und PostgreSQL. Ein BFF mit Fachmodulen hält Laufzeit und Deployment überschaubar.
- **E6h · UI und Themes** Reka UI liefert ungestaltete Vue-Komponenten für interaktive Bedienelemente. So können wir Tastatur- und Fokusverhalten wiederverwenden und das Mondwacht-Design selbst gestalten. Dart Sass übersetzt unser SCSS. App und Storybook laden dasselbe [globale Theme](../../frontend/src/app/theme.scss). CSS-Variablen steuern die Modi `dark` und `light` zur Laufzeit. Komponentenspezifische Regeln bleiben im jeweiligen Vue-Baustein. Für Layouts verwenden wir CSS Grid und Flexbox. Wir pflegen die Gestaltung selbst und prüfen die Bedienung in beiden Modi.
- **G06-D · Manueller API-Client** OpenAPI bleibt der verbindliche Vertrag des BFF. Wir pflegen TypeScript-DTOs und typisierte HTTP-Funktionen auf Basis der nativen Fetch API selbst. Wir verzichten auf externe und selbst entwickelte Client-Generatoren. Adapter in der App übersetzen Antworten und technische Fehler für die Ports der Features. Die Features verantworten ihre Fachtypen, Query-Fabriken und fachliche Fehlerbehandlung.
  **Folgen** Der Typecheck allein erkennt keine Abweichung vom BFF. Ein automatisierter Schemavergleich macht Vertragsänderungen sichtbar. Bei Änderungen prüfen wir im selben Auftrag beide Seiten und passen betroffene DTOs, Aufrufe und Tests an. Kritische Antwortfelder prüfen wir bei Bedarf zur Laufzeit. Eine Neubewertung lohnt sich bei konkret beobachtetem Wartungsaufwand.
- **E12** Strikte Importgrenzen für [Vue](../../frontend/AGENTS.md) und [Python](../../bff/AGENTS.md) einschließlich öffentlicher Schnittstellen. Enforcement über ESLint Boundaries und Import Linter. [Prüfungen](../../instructions/quality.md) lokal und in CI. Die vier Backend-Schichten API, Application, Domain und Infrastructure sind bestätigt.
  **Präzisierung vom 15.12.2026** Die Schichten bestimmen Abhängigkeiten. Module benennen ihren fachlichen Begriff, Anwendungsfall oder Adapter. Eigenständige Entscheidungen müssen isoliert prüfbar und geprüft sein. Integrationstests belegen zusätzlich das Zusammenspiel mit den echten Abhängigkeiten. Die [Testanleitung](../../instructions/testing.md) und die Regeln des jeweiligen Teilprojekts konkretisieren diese Aufteilung.
- **E5a–E5c** Installierbare PWA. Bereits geladene Charaktere für den Spielbetrieb lokal verfügbar halten. Automatisch speichern und beim Öffnen sowie nach Wiederverbindung synchronisieren. Echtzeit zwischen Geräten später. IndexedDB vorgesehen, konkrete Bibliothek offen.
- **E8b–E8d** Freigabeliste für E-Mail-Adressen, Passwort und serverseitige Sessions. Frontend und /api auf demselben Origin. Mit sicherem Session-Cookie, CSRF-Schutz, serverseitiger Autorisierung und sauber getrennten Benutzer-Caches planen. Später zusätzliche Login-Verfahren einschließlich Discord. Keine Django-Abhängigkeit.
- **E4a–E4h** Getrennte Daten für allgemeine Regeln, Kampagnen und persönlichen Inhalt. Später Kampagnenvorgaben mit individuellen Overrides. Zur Laufzeit im MVP nur System- und persönliche Daten. Die Regelpakete enthalten weder Nutzerkonten noch aktuellen Spielstand.
- **E7** Zusätzlicher Hetzner Cloud Server, Docker Compose, Caddy, Staging und Produktion auf einem VPS. OpenTofu für Cloud-Ressourcen, Ansible für Serverzustand. GitHub Actions für CI/CD. Frühe reale E2E-Integration. Neues Hosting kann Kosten verursachen. Die konkrete Bestellung ist separat zu autorisieren.

## Folgen und offene Detailentscheidungen

| ID | Vorschlag oder offene Entscheidung | Zeitpunkt |
|---|---|---|
| E9 | Details des Bearbeitungsmodus klären. | Vor W07 |
| E10 | Vorläufige Abgrenzung siehe [Produkt](../product.md). Offline-Änderungen mit stabilen Operations-IDs, Revision und lokaler Warteschlange erproben. Persistenzmodell, Konfliktauflösung und Umfang der Historie offen. | Vor schreibendem Offline-Betrieb |
| E11 | Servergröße, Standort, Betriebssystem, Domains, Secret- und State-Speicher, Mailversand, Backup-Ziele, Monitoring und Freigabeprozess offen. | Vor Bestellung bzw. produktiver Nutzung |
| E12 | Konkrete Tool-Versionen, CI-Laufzeiten, Branching und Issue-Verwaltung im ersten Durchstich klären. | Beim Aufbau |

Die nächste Session kann lokal anfangen. Weder der finale App-Name noch offene D&D-Regelfragen blockieren den ersten Durchstich.
