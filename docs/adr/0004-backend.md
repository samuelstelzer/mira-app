# ADR 0004 · TypeScript-Backend mit Fastify und Drizzle

**Beschlossen am 19.12.2026 · Zielarchitektur.** Ersetzt den Python-Anteil von G04 und E6a–E6g sowie das Python-spezifische Werkzeug aus E12. Die Schichten, OpenAPI, der manuelle Client und [Datenbankrollen](0002-database-roles.md) bleiben erhalten.

## Kontext

Die spätere serverseitige Prüfung soll dieselben Regeln ausführen wie die Vorschau im Browser. Node.js ermöglicht beiden Anwendungen, die TypeScript-Pakete direkt zu verwenden. Der modulare Monolith hält den Betriebsaufwand bei einem Backend. Eine explizite Verdrahtung macht fachliche Aufrufe ohne HTTP-Server und Datenbank prüfbar.

## Q84 · Backend als modularer Monolith

Ein Backend stellt fachliche API-Operationen und auf das Frontend zugeschnittene Leseoperationen bereit. Die BFF-Verantwortung bleibt innerhalb desselben Dienstes. Zielname des Verzeichnisses ist `backend/`.

## Q85b · Getrennte Anwendungen

Das eigenständige Vue-Frontend mit Vite bleibt bestehen. Das künftige Backend ist eine eigenständige TypeScript-Anwendung. Nuxt und Nitro sind ausgeschieden.

## Q85 · Fastify ohne NestJS

Ziel ist ein TypeScript-Backend mit Node.js und Fastify.

- **BF1** Fastify-Importe auf den Anwendungsstart unter `app/` und die HTTP-Schicht begrenzen.
- **BF2** Fachliche Anwendungsfälle in frameworkunabhängigem TypeScript schreiben.
- **BF3** Abhängigkeiten beim Anwendungsstart explizit verdrahten und übergeben.
- **BF4** Infrastrukturadapter implementieren fachlich definierte Ports.
- **BF5** Keine globale Service Registry.
- **BF6** Keine implizite Auflösung fachlicher Abhängigkeiten über Decorators.
- **BF7** Kein zusätzlicher DI-Container.
- **BF8** Fachliche Fehler erst an der API-Grenze in HTTP-Fehler übersetzen.
- **BF9** Erlaubte und verbotene Abhängigkeiten durch verpflichtende Architekturtests absichern.
- **BF10** Die Backend-Domain bleibt unabhängig von Fastify und Datenbankbibliotheken.

## Q88 · Datenbankzugriff mit Drizzle ORM

Die PostgreSQL-Adapter des TypeScript-Backends verwenden Drizzle ORM. Die fachlichen Ports bleiben unabhängig von Drizzle und vom Tabellenschema. Die [Speichergrenzen aus Q89](../../specs/persistence/README.md) werden ab LA-K schrittweise eingeführt.

**Q88a · Regelkontext in LA-K** Der [Port](../../backend/application/rule-context.ts) löst Pflichtziele über die in [RK2a](../../specs/persistence/rule-context.md) ausgewählten Paketstände auf. Der [Adapter](../../backend/infrastructure/database/rule-context.ts) liest für DB20 die Auswahl und ihre Definitionen in einer gemeinsamen schreibgeschützten Transaktion mit `REPEATABLE READ`. Damit stammen Revision und Fassungen aus demselben Datenbankstand. Der [Seed](../../backend/infrastructure/database/seed.ts) verwendet dieselbe Auflösung innerhalb seiner Schreibtransaktion als DB19 mit aktiver DB18. Ein Fehlschlag hinterlässt keinen neuen Kontext.

**Q88b · HB1** Der [Homebrew-Adapter](../../backend/infrastructure/compendium/homebrew.ts) kombiniert eigene Metadaten und öffentliche Datenschemas gemäß DG2. Der Seed schreibt Definition und abgeleitete Pflichtbeziehungen gemeinsam. Die beiden optionalen Zielspalten in T6 sichern per Fremdschlüssel und Exklusivitätsprüfung genau eine Zielherkunft. Die [Auflösung](../../backend/application/homebrew.ts) prüft im selben Datenbankstand die Übereinstimmung mit den fachlichen Verweisen, Sichtbarkeit im Kontext und Zieltyp. Eine installierte Identität allein genügt nicht. Vorlagen-ID und Inhalts-Hash bleiben gemäß Q206 als JSONB in T5 ohne Fremdschlüssel.

**Q88c · LA1** Der [Charakterabruf](../../backend/application/character.ts) verwendet den Kontext der fest konfigurierten Figur. Der [Adapter](../../backend/infrastructure/database/character.ts) liest Figur, Besitz und benötigte Definitionen gemeinsam mit DB20 in einer schreibgeschützten Transaktion unter `REPEATABLE READ`. Der [Charakter-Seed](../../backend/infrastructure/database/seed-character.ts) prüft denselben Datenstand innerhalb seiner eigenen Schreibtransaktion. Die [HTTP-Operation](../../backend/http/character.ts) bildet Fehler auf die Antworten aus [OpenAPI](../../specs/openapi.json) ab. Die Prüfung des Dokuments unterscheidet die erste Stufe von allen weiteren über `prefixItems` und `items`.

## Q90 · SQL-Migrationen mit Drizzle Kit

- **Q90-MG1** Das Drizzle-Schema definiert die Tabellenstruktur.
- **Q90-MG2** Drizzle Kit erzeugt SQL-Migrationen. Vor der Anwendung werden sie geprüft, bei Bedarf ergänzt und versioniert.
- **Q90-MG3** PostgreSQL-Berechtigungen werden explizit in SQL gepflegt.
- **Q90-MG4** `mise run db:migrate` führt Migrationen mit dem Login `mira_migrator` und der aktiven Rolle `mira_owner` aus.
- **Q90-MG5** Der Seed läuft separat über `mise run db:seed`.
- **Q90-MG6** Rückmigrationen des neuen Modells isoliert gegen dessen eigenen Ausgangsstand prüfen.
- **Q90-MG7** Beim Backend-Start wird das Datenbankschema niemals automatisch verändert.

## Q91 · PostgreSQL-Treiber und Verbindungen

Das Backend nutzt Drizzle ORM mit `node-postgres` (`pg`).

- **PG1** Pro Backend-Prozess gibt es einen gemeinsamen Verbindungspool für die Anwendung.
- **PG2** Der Backend-Prozess initialisiert den Pool beim Start und schließt ihn beim Beenden.
- **PG3** Nur die Datenbankinfrastruktur greift direkt auf den Treiber zu.
- **PG4** Die Anwendung verwendet `mira_app`. Migrationen nutzen separate Verbindungen mit `mira_migrator` und der aktiven Rolle `mira_owner` gemäß Q90-MG4. Der Importprozess erhält eine eigene Verbindung als `mira_importer` gemäß [DB21](0002-database-roles.md).

## Folgen

Mit Drizzle lassen sich Schema und Abfragen in TypeScript pflegen. Die Prüfung des erzeugten SQL, der Berechtigungen und der Rückmigration bleibt eigene Arbeit. SQL, Tabellen- und Treibertypen bleiben innerhalb der Infrastruktur.

**Review-AR4 · Neustart.** Innerhalb von [LA-K](../../specs/compendium/README.md) bereitet LA0 den TypeScript-Workspace, die Backend-Grenzen und die lokalen Datenbankrollen vor. Das Python-Backend wird bei der Umstellung vollständig abgelöst. Weder ein W03-Nachbau noch ein paralleler Betrieb, eine Übernahme alter Daten oder ein kompatibles HTTP-Schema sind erforderlich. LA-K führt die erste Migration auf leerer Datenbank, Import und Auflösung ein. Fastify-Routen und der erste gemeinsame OpenAPI-Vertrag folgen mit LA1. [W03](../../specs/2026-12-14_W03_character-play-view.md) bleibt Referenz für sichtbare Ergebnisse und Fehlerverhalten.

Setup, Entwicklung, Migrationen, Seed und Prüfungen wechseln mit dem jeweiligen Bedarf zur TypeScript-Werkzeugkette.

**Q90-MG6a · Initialmigration in LA-K** Der [Migrationsadapter](../../backend/infrastructure/database/migrate.ts) führt die versionierten SQL-Dateien über Drizzle mit einem einzelnen `pg.Client` aus. Das Journal liegt in `drizzle`. Für die isolierte Rückprobe entfernt [explizites SQL](../../backend/infrastructure/database/__tests__/rollback.sql) die angelegten Objekte und das Journal in einer Transaktion ohne `CASCADE`. Der Rückweg ist ausschließlich Teil von Q9b-M. Eine Rücknahme im Betrieb bleibt offen.

## Q77 · Ausblick auf spätere Schreiboperationen

Für spätere regelgebundene Schreibvorgänge gilt die vollständige serverseitige Prüfung aller unterstützten Regeln. F01 bleibt lesend.

- **SV1** Das Frontend berechnet Vorschauen lokal.
- **SV2** Der Client übermittelt die getroffenen Entscheidungen.
- **SV3** Das Backend lädt den maßgeblichen gespeicherten Charakterzustand.
- **SV4** Das Backend ermittelt die gültigen Regeldefinitionen.
- **SV5** Beide Anwendungen verwenden dieselben Mechanics-Pakete.
- **SV6** Das Backend prüft sämtliche unterstützten fachlichen Voraussetzungen.
- **SV7** Das Backend berechnet den resultierenden Charakterzustand selbstständig.
- **SV8** Nur validierte Änderungen werden persistiert. BL5 gilt weiterhin für abgeleitete Werte.
- **SV9** Individuelle Homebrew-Definitionen bleiben innerhalb der unterstützten Mechaniken zulässig.

Im Prüffall B1 bleibt die Figur bei einem ungültigen Wurf von 47 auf einem W10 unverändert. B2 darf eine eigene Schildvariante mit gültigen, unterstützten Effekten sein. Die Konfliktbehandlung für Offline-Änderungen bleibt offen.
