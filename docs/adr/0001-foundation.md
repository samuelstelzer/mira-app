# ADR 0001 · App, Regeln und Betrieb

Stand 14.12.2026. Beschlossene Grundlage mit separat gekennzeichneten offenen Punkten. Die App soll in Solo-Entwicklung wartbar bleiben und auf der beruflichen Erfahrung mit Vue und FastAPI aufbauen.

## Entscheidungen

- **RS1–RS2** Der Ordner dnd gruppiert eigenständige Projekte. app ist ein Monorepo für frontend, bff, e2e und Projektdokumentation. rules wird separat gepflegt. Private Spielunterlagen bleiben daneben. Das projektübergreifende infrastructure-Repo liegt neben dnd. Weitere APIs erst bei konkretem Bedarf.
- **E6a–E6g** TypeScript, Vue 3, Vite, Vue Router, Pinia, Pinia Colada und Vue I18n. Storybook verbindlich, Tailwind und shadcn-vue erproben. Python, FastAPI, Pydantic, SQLAlchemy, Alembic und PostgreSQL. OpenAPI als Schnittstellenvertrag, generierter TypeScript-Client vorgesehen. Ein BFF mit Fachmodulen hält Laufzeit und Deployment überschaubar.
- **E12** Strikte Importgrenzen für [Vue](../../frontend/AGENTS.md) und [Python](../../bff/AGENTS.md) einschließlich öffentlicher Schnittstellen. Enforcement über ESLint Boundaries und Import Linter. [Prüfungen](../../instructions/quality.md) lokal und in CI. Die vier Backend-Schichten API, Application, Domain und Infrastructure sind bestätigt.
  **Präzisierung vom 15.12.2026** Die Schichten bestimmen Abhängigkeiten. Module benennen ihren fachlichen Begriff, Anwendungsfall oder Adapter. Eigenständige Entscheidungen müssen isoliert prüfbar und geprüft sein. Integrationstests belegen zusätzlich das Zusammenspiel mit den echten Abhängigkeiten. Die [Testanleitung](../../instructions/testing.md) und die Regeln des jeweiligen Teilprojekts konkretisieren diese Aufteilung.
- **E5a–E5c** Installierbare PWA. Bereits geladene Charaktere für den Spielbetrieb lokal verfügbar halten. Automatisch speichern und beim Öffnen sowie nach Wiederverbindung synchronisieren. Echtzeit zwischen Geräten später. IndexedDB vorgesehen, konkrete Bibliothek offen.
- **E8b–E8d** Freigabeliste für E-Mail-Adressen, Passwort und serverseitige Sessions. Frontend und /api auf demselben Origin. Mit sicherem Session-Cookie, CSRF-Schutz, serverseitiger Autorisierung und sauber getrennten Benutzer-Caches planen. Später zusätzliche Login-Verfahren einschließlich Discord. Keine Django-Abhängigkeit.
- **E4a–E4h** Getrennte Daten für allgemeine Regeln, Kampagnen und persönlichen Inhalt. Später Kampagnenvorgaben mit individuellen Overrides. Zur Laufzeit im MVP nur System- und persönliche Daten. Die Regelpakete enthalten weder Nutzerkonten noch aktuellen Spielstand.
- **E7** Zusätzlicher Hetzner Cloud Server, Docker Compose, Caddy, Staging und Produktion auf einem VPS. OpenTofu für Cloud-Ressourcen, Ansible für Serverzustand. GitHub Actions für CI/CD. Frühe reale E2E-Integration. Neues Hosting kann Kosten verursachen. Die konkrete Bestellung ist separat zu autorisieren.

## Folgen und offene Detailentscheidungen

| ID | Vorschlag oder offene Entscheidung | Zeitpunkt |
|---|---|---|
| E9 | Arbeitstitel D&D App. Vorschlag für die erste Story: kompakte mobile Ansicht mit dezenten Fantasy-Elementen und getrenntem Bearbeitungsmodus. Themes, endgültige visuelle Sprache und Sprachstandard offen. | Erste Story |
| E10 | Vorläufige Abgrenzung siehe [Produkt](../product.md). Offline-Änderungen mit stabilen Operations-IDs, Revision und lokaler Warteschlange erproben. Persistenzmodell, Konfliktauflösung und Umfang der Historie offen. | Vor schreibendem Offline-Betrieb |
| E11 | Servergröße, Standort, Betriebssystem, Domains, Secret- und State-Speicher, Mailversand, Backup-Ziele, Monitoring und Freigabeprozess offen. | Vor Bestellung bzw. produktiver Nutzung |
| E12 | Konkrete Tool-Versionen, CI-Laufzeiten, API-Generator, Branching und Issue-Verwaltung im ersten Durchstich klären. | Beim Aufbau |

Die nächste Session kann lokal anfangen. Weder der finale App-Name noch offene D&D-Regelfragen blockieren den ersten Durchstich.
