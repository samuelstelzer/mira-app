# Entwicklungsplan

## Erster Durchstich

**G01 · Reihenfolge** Zuerst W01–W04 lokal mit Docker Desktop abnehmen. Direkt danach folgt eine eigene [INF-Session](#inf--infrastruktur) für das Infrastruktur-Repository und die separat freizugebende Hetzner-VPS-Bestellung. Anschließend W05 über GitHub Actions nach Staging (STA) ausrollen und dort über HTTPS prüfen.

**W01 · Ausgangspunkt** Lies [AGENTS.md](../AGENTS.md). Prüfe Branch, Status, lokale mise-Konfiguration, globale Tool-Auswahl und installierte Versionen. Das Repo enthält bereits Anweisungen. Beim Generieren eines Projekts in frontend oder bff bestehende Dateien bewahren. Keine Generatoroption verwenden, die den Zielordner leert.

**G02 · Lokale Betriebsarten** Für W03 die getrennten Entwicklungsstarts von BFF, Frontend und Storybook gemäß [QA6](../instructions/quality.md#qa6--lokale-entwicklung) vorsehen. Im Alltag laufen Vue und FastAPI über mise mit automatischem Neuladen und PostgreSQL in Docker Compose. Für die lokale Abnahme vor W05 läuft derselbe Playwright-Test zusätzlich gegen die gebauten Frontend- und BFF-Images mit PostgreSQL in einem eigenen Compose-Projekt.

**W02 · Reproduzierbares Setup** Lege die benötigten mise-Tasks, pnpm-Konfiguration und uv-Projektdateien mit Lockfiles an. Ergänze die Befehle im README erst nach Ausführung. Docker Compose startet lokal ein isoliertes PostgreSQL. Dokumentiere alle benötigten Variablen in einer zugangsdatenfreien Vorlage.

**W03 · Erste echte Strecke** Migration und synthetische Testfigur, FastAPI-Leseoperation, manuell gepflegter Fetch-Client gemäß G06-D, Vue-Ansicht und Storybook-Story. Der lesende Charakterbogen (F01) zeigt zunächst Name, Stufe und TP als Zahlenpaar mit einfachem Balken. Kampfzustände gehören zu F02 und F03. Unbekannte aktuelle TP bleiben erkennbar. Ein Playwright-Test prüft Werte, die tatsächlich aus der Datenbank über den BFF kommen. Keine privaten Daten oder schreibenden Demo-Endpunkte öffentlich bereitstellen.

**G05 · Referenz für W03** Verwende [Mira Thalwind](../examples/mondwacht/mira.json) und die [Spielansicht SB2–SB6](../examples/mondwacht/README.md) aus dem bestätigten Entwurf. Prüfe 31/42, unbekannt, 0/42 und 42/42 getrennt. Änderungen am Testspielstand erfolgen direkt in der isolierten Testdatenbank. Die erste App-Ansicht bleibt lesend.

**W04 · Prüfungen** Richte die [Prüfmatrix](../instructions/quality.md) für die ersten Module ein. Belege funktionierende Importgrenzen durch positive und negative Tests. Halte die Staging-Vorbereitung parallel zum ersten lokalen Durchstich klein. Keine CI-Erfolge behaupten, solange nur lokal getestet wurde.

**W04a · Bestehende BFF-Tests** Prüfe W03 anhand der [BFF-Testregeln](../bff/AGENTS.md#test-ownership). Trenne unabhängige Fälle für Figurenauswahl, HTTP-Fehler, Schreibschutz, Migration und wiederholtes Laden der Beispieldaten. Ergänze fehlende isolierte Nachweise und erhalte die PostgreSQL- und Vertragsprüfungen. Belege für Q9a und Q9b, welche Fälle jeweils ausgeführt wurden.

**W05 · Staging** Nutze die Infrastruktur unten, sobald sie bereitsteht. Baue unveränderliche Images, deploye in die isolierte Staging-Umgebung und prüfe über HTTPS. Vor der Anmeldung nur synthetische Daten in einer zugriffsbeschränkten Testumgebung. Dokumentiere Ziel, getestete Revision, Ergebnis und Rollback.

**Abnahme W01–W05** Ein frischer Checkout ist reproduzierbar startbar. Storybook und Browser zeigen denselben Zustand. Der Test scheitert bei falschen Daten. Staging wird separat verifiziert. Wenn ein externer Zugriff noch fehlt, setze die lokale Entwicklung fort und halte den ausstehenden Nachweis fest.

## Empfohlene weitere Reihenfolge

| ID | Ergebnis | Akzeptanz |
|---|---|---|
| W06 | Konten, Sessions, Freigabeliste und Besitzprüfung | P01 und AT5 |
| W07 | Manuelle Charakterübernahme, Bearbeitung, Inventar und JSON-Rundlauf | P02–P03, P06, AT1 und AT4 |
| W08 | Session-Modus (F02) am Tisch mit asynchronem Spielstand und offline wiederholbarem Trankverbrauch | AT2 und AT3 vor Ausweitung auf weitere Aktionen |
| W09 | Regelpaket, Ressourcen, Rast, Zauber und Stufenentwicklung | P05, P07–P08, P14 und AT6 |
| W10 | Hintergrund, Notizen, lokalisierte Ansichten, Wiederherstellung und Freigabe | P09–P16 und AT7. Sprachen und Zugriffsschutz ab dem ersten Modul mitdenken. |

Anforderungen und Tests stehen im [Produktdokument](product.md). Erste Versionen dürfen schmal bleiben. Die Reihenfolge ist ein Vorschlag.

## Zusammenarbeit der Repositories

### INF · Infrastruktur

- **INF1** Eigenes privates Repository für mehrere Projekte. Das bestehende Webhosting S für eine andere Website ist kein Docker-VPS. Vor Bestellung getrennt klären, welcher Cloud-Server, welches Budget und welche DNS-Zone verwendet werden. Keine bestehende Website anfassen.
- **INF2** OpenTofu verwaltet Hetzner-Ressourcen. Vor Anwendung Plan prüfen. State, Zugänge und Schlüssel geschützt außerhalb von Git halten. Ansible richtet Linux und Docker reproduzierbar ein. Lokaler Einsatz über WSL und alternativ Linux-CI vorgesehen.
- **INF3** Caddy terminiert HTTPS und leitet /api an den BFF, den Rest ans Frontend. Staging und Produktion mit eigenen Domains, Datenbanken, Zugängen, Netzwerken und Volumes trennen. Beide Umgebungen teilen das Ausfallrisiko des Hosts.
- **INF4** App-Repo verantwortet Tests, Dockerfiles, Anwendungs-Compose, Migrationen und Image-Build. Infra-Repo verantwortet Host, Routing, umgebungsspezifische Werte, Ausrollen der freigegebenen Image-Version und Backups. Vorschlag: GHCR, identisches Image von Staging nach Produktion, Prüfung vor Freigabe, dokumentierter Rollback einschließlich Migrationsrisiken.
- **INF5** Vor echten Daten verschlüsseltes externes Backup und Wiederherstellung in getrennter Datenbank erproben. Aufbewahrung, Fehlerbenachrichtigung und Aktualisierungen dokumentieren. Keine Secret-Werte in Anleitungen oder Logs.

### RULES · Wissensbasis

- **RU1** Eigenständiges, perspektivisch öffentliches Git-Repo. [Open Knowledge Format](https://github.com/open-knowledge-format/open-knowledge-format/blob/main/SPEC.md) als bearbeitbare Quelle. Ergänzende Schemas validieren fachliche Felder. Erzeuge deterministische versionierte Pakete für Frontend und BFF. Eine Rules API ist später möglich und entfällt im MVP.
- **RU2** Beginne mit den für die erste Spielfigur benötigten freigegebenen Ausschnitten. Fernziel sind beide vollständigen [SRDs 5.1 und 5.2.1](https://www.dndbeyond.com/srd). Stabile IDs, Editionsvarianten und Sprachfassungen getrennt halten. Beispiel zum Erproben: Bless / Segnen in beiden Editionen. Quelldokument, Version, Fundstelle, Lizenz, erforderliche Namensnennung und Änderungen dokumentieren.
- **RU3** Automatisierter Import mit KI-unterstützter Strukturierung und anschließender Prüfung ist erwünscht. Keine KI-Abhängigkeit zur Laufzeit. Prüfe Referenzen, Dubletten, Übersetzungen, Werte und reproduzierbare Ausgabe. Keine kompletten Wikis oder Inhalte mit ungeklärten Rechten übernehmen. Für fehlende Inhalte private Ergänzungen und Links ermöglichen.
- **RU4** Das erste App-Inkrement kann mit einer kleinen synthetischen Testdefinition starten. Vor produktiver Nutzung Paketformat und Versionsbezug abstimmen. Eine neue Paketversion darf bestehende Figuren nicht unbemerkt verändern.
