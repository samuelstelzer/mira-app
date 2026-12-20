# Entwicklungsplan

## Q73 · Lieferreihenfolge

**G01 · Lokale Entwicklung vor Staging** Die lokale Abnahme des vollständigen lesenden Bogens geht der Auslieferung nach Staging voraus. Die [Spezifikationen](../specs/README.md) verknüpfen die Liefergrenzen mit den zugehörigen Prüfungen.

- **DP1** W03 dokumentiert den Prototyp. Die vorhandenen Nachweise genügen als Ausgangspunkt. W04 begleitet die jeweils neu eingeführten Grenzen.
- **DP2** [LA-K](../specs/compendium/README.md) umfasst die vorbereitende Taskgruppe LA0 und endet am lesenden Backend-Port. LA1 liefert den ersten sichtbaren Leseweg. Danach gilt [Q74](../specs/character-sheet/README.md#q74--lieferabschnitte-und-abnahme) mit LA3 vor LA2.
- **DP3** Storybook und Playwright mit jedem betroffenen Abschnitt erweitern.
- **DP4** Anschließend die [Infrastruktur für Mira](#inf--infrastruktur) und W05 angehen. Jede kostenpflichtige Bestellung separat freigeben lassen.
- **DP5** Konten, Bearbeitung und Session-Modus bleiben eigenständige spätere Vorhaben.

## Setup und Prototyp

**W01 · Ausgangspunkt** Lies [AGENTS.md](../AGENTS.md). Prüfe Branch, Status, lokale mise-Konfiguration, globale Tool-Auswahl und installierte Versionen. Die Befehle im [README](../README.md) gelten für den ausführbaren Stand.

**G02 · Lokale Betriebsarten** W03 verwendete Vue, FastAPI und PostgreSQL. Für LA1 starten Frontend und Fastify getrennt gemäß [QA6](../instructions/quality.md#qa6--lokale-entwicklung). Storybook läuft unabhängig vom BFF. Q10 prüft die gebaute Vue-App mit dem lokalen TypeScript-Backend und einem isolierten PostgreSQL je Fall. Für die lokale Abnahme vor W05 läuft derselbe Playwright-Test zusätzlich gegen die gebauten Frontend- und BFF-Images mit PostgreSQL in einem eigenen Compose-Projekt.

**W02 · Reproduzierbares Setup** Pflege die mise-Tasks, den pnpm-Katalog und das gemeinsame Lockfile im Repository-Root. Ergänze die Befehle im README erst nach Ausführung. Docker Compose startet lokal ein isoliertes PostgreSQL. Dokumentiere alle benötigten Variablen in einer zugangsdatenfreien Vorlage.

**W03 · Erste echte Strecke** Migration, synthetische Testfigur, FastAPI-Leseoperation, Fetch-Client gemäß G06-D, Vue und Storybook zeigen die erste Übersicht des [Charakterbogens F01](product.md). Playwright prüft die Werte über den BFF aus PostgreSQL. Keine privaten Daten oder schreibenden Demo-Endpunkte öffentlich bereitstellen.

**G05 · Referenz für W03** Verwende [Mira Thalwind](../examples/mondwacht/mira.json) und [T02–T07](../specs/2026-12-14_W03_character-play-view.md). Ändere Werte nur in der isolierten Testdatenbank. Die TP-Balken der HTML-Studie gehören nicht zu F01.

**W04 · Prüfungen** Richte die [Prüfmatrix](../instructions/quality.md) für die ersten Module ein. Belege funktionierende Importgrenzen durch positive und negative Tests. Halte die Staging-Vorbereitung parallel zum ersten lokalen Durchstich klein. Keine CI-Erfolge behaupten, solange nur lokal getestet wurde.

**W04a · W03-Referenz** Die [Browserfälle](../frontend/e2e/w03/), [OpenAPI](../specs/w03/openapi.json) und [T02–T14](../specs/2026-12-14_W03_character-play-view.md) dokumentieren frühere Ergebnisse und Fehlerfälle. Bei der jeweiligen neuen Schnittstelle Auswahl, HTTP-Fehler, Schreibschutz, Migration und wiederholten Seed erneut fachlich prüfen. Eine vollständige Abnahme des alten Backends ist keine Voraussetzung.

## Lokale Erweiterung und Auslieferung

**Q74 · Abnahmegrenzen** Die erste gemeinsame Abnahme erfolgt in LA-K gemäß K6–K10. CT16 prüft den Paketweg gegen frisches PostgreSQL, CT19 die tatsächlich eingeführten Modulgrenzen. LA0 hat keine eigene Abnahme. Erst LA1 verbindet Browser, Fastify und PostgreSQL. Die isolierte Testvorbereitung stellt E1–E3 vor dem Abruf bereit. LA12 führt die [Nachweise](../specs/character-sheet/testing.md) zusammen.

**Q132 · Images und Datenbank** Die App-CI prüft Migrationen und Regelpaketimport gegen isoliertes PostgreSQL. Die unveränderlichen Images für Frontend (CI1) und Backend (CI2) werden gemeinsam freigegeben. CI2 enthält Migrationen, Importer und Regelpaket. Das Infrastruktur-Repository steuert Migration und Import als separate Aufrufe des Backend-Images vor dem Start der neuen Version. Für Produktion werden dieselben in Staging geprüften Images verwendet. Für die getrennten Aufrufe gelten [DB19–DB21](adr/0002-database-roles.md) und R4c/R4d im Infrastruktur-Repo. Ein Importfehler stoppt die Auslieferung. Ein Rollback ändert keine Paketauswahl.

**W05 · Staging** Nutze die Infrastruktur unten, sobald sie bereitsteht. Baue unveränderliche Images, deploye in die isolierte Staging-Umgebung und prüfe über HTTPS. Vor der Anmeldung nur synthetische Daten in einer zugriffsbeschränkten Testumgebung. Dokumentiere Ziel, getestete Revision, Ergebnis und Rollback.

**Nachweise für W01–W05, LA-K und LA1–LA12** Lokal die ausgeführten Befehle und Ergebnisse dokumentieren. CI mit Lauf und Revision separat ausweisen. Für Staging den HTTPS-Test gesondert belegen. Ein frischer Checkout ist reproduzierbar startbar. Storybook und Browser zeigen denselben Zustand. Der Test scheitert bei falschen Daten. Staging wird separat verifiziert. Wenn ein externer Zugriff noch fehlt, setze die lokale Entwicklung fort und halte den ausstehenden Nachweis fest.

## Empfohlene weitere Reihenfolge

| ID | Ergebnis | Akzeptanz |
|---|---|---|
| W06 | Konten, Sessions, Freigabeliste und Besitzprüfung | P01 und AT5 |
| W07 | Manuelle Charakterübernahme, Bearbeitung, Inventar und JSON-Rundlauf | P02–P03, P06, AT1 und AT4 |
| W08 | Session-Modus (F02) am Tisch mit asynchronem Spielstand und offline wiederholbarem Trankverbrauch | AT2 und AT3 vor Ausweitung auf weitere Aktionen |
| W09 | Regelpakete erweitern, Ressourcen und Zauber verbrauchen, Rast und Stufenentwicklung | P05, P07–P08, P14 und AT6 |
| W10 | Hintergrund und Notizen bearbeiten, Lokalisierung ausbauen, Wiederherstellung und Freigabe | P09–P16 und AT7. Sprachen und Zugriffsschutz ab dem ersten Modul mitdenken. |

Anforderungen und Tests stehen im [Produktdokument](product.md). Erste Versionen dürfen schmal bleiben. Die Reihenfolge ist ein Vorschlag.

## Zusammenarbeit der Repositories

### INF · Infrastruktur

- **INF1** Das separate Infrastruktur-Repository besteht bereits. Die Anbindung von Mira ist ein eigener Schritt. Das bestehende Webhosting S für eine andere Website ist kein Docker-VPS. Vor Bestellung getrennt klären, welcher Cloud-Server, welches Budget und welche DNS-Zone verwendet werden. Keine bestehende Website anfassen.
- **INF2** OpenTofu verwaltet Hetzner-Ressourcen. Vor Anwendung Plan prüfen. State, Zugänge und Schlüssel geschützt außerhalb von Git halten. Ansible richtet Linux und Docker reproduzierbar ein. Lokaler Einsatz über WSL und alternativ Linux-CI vorgesehen.
- **INF3** Caddy terminiert HTTPS und leitet /api an den BFF, den Rest ans Frontend. Staging und Produktion mit eigenen Domains, Datenbanken, Zugängen, Netzwerken und Volumes trennen. Beide Umgebungen teilen das Ausfallrisiko des Hosts.
- **INF4** App-Repo verantwortet Tests, Dockerfiles, Anwendungs-Compose, Migrationen und Image-Build. Infra-Repo verantwortet Host, Routing, umgebungsspezifische Werte, Ausrollen der freigegebenen Image-Version und Backups. Q132 regelt die Übergabe. GHCR ist ein Vorschlag.
- **INF5** Vor echten Daten verschlüsseltes externes Backup und Wiederherstellung in getrennter Datenbank erproben. Aufbewahrung, Fehlerbenachrichtigung und Aktualisierungen dokumentieren. Keine Secret-Werte in Anleitungen oder Logs.

### RULES · Wissensbasis

- **RU1** Das [Kompendium](adr/0005-compendium.md) ist Teil des App-Monorepos. JSON und optionale lokalisierte Markdown-Dateien bilden die Quellen. Schema und Builder erzeugen geprüfte, versionierte Pakete. Das Backend liest die installierten Definitionen über einen Port. Die [Mechanics](adr/0007-mechanics.md) werten die Parameter aus.
- **RU2** Nach dem synthetischen Einstieg nur freigegebene Ausschnitte übernehmen. Fernziel sind beide vollständigen [SRDs 5.1 und 5.2.1](https://www.dndbeyond.com/srd). Stabile IDs, Editionsvarianten und Sprachfassungen getrennt halten. Bless / Segnen eignet sich als Vergleich beider Editionen. Quelldokument, Version, Fundstelle, Lizenz, erforderliche Namensnennung und Änderungen dokumentieren.
- **RU3** Für die spätere redaktionelle Aufbereitung ist eine KI-unterstützte Strukturierung mit anschließender Prüfung erwünscht. Keine KI-Abhängigkeit zur Laufzeit. Prüfe Referenzen, Dubletten, Übersetzungen, Werte und reproduzierbare Ausgabe. Keine kompletten Wikis oder Inhalte mit ungeklärten Rechten übernehmen. Für fehlende Inhalte private Ergänzungen und Links ermöglichen.
- **RU4** LA-K durchläuft Build, Migration, transaktionalen Import, Seed und Auflösung mit einem kleinen synthetischen Bestand. Paketinstallation und Aktivierung bleiben getrennt. Bestehende Figuren behalten ihre Auswahl. Vor produktiver Nutzung die Aufbewahrung verwendeter Paketstände klären.
