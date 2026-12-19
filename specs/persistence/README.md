# PostgreSQL · Speichergrenzen und Import

**Entwurf · [ADR 0006](../../docs/adr/0006-persistence.md).** Der [W03-Prototyp](../2026-12-14_W03_character-play-view.md) verwendet ein relationales Schema. Die folgenden Tabellen gehören zum neuen Modell.

| ID | Ab wann | Daten und Abnahme |
|---|---|---|
| PDB1 | [LA-K](../compendium/README.md) | Paketstände, Verweise und [Regelkontext](rule-context.md) bis zur Auflösung am Port. |
| PDB2 | LA1 | [Charakterdokument](character-document.md), benötigte Ausrüstung und optionale [Bild-IDs](../media/README.md) für die berechnete Übersicht. |
| PDB3 | Mit den jeweiligen Ansichten | [Inventar, Lagerorte und Notizen](inventory-and-notes.md) mit eigenen Revisionsgrenzen. |
| PDB4 | Fortlaufend | [Prüffälle](testing.md) ergänzen die Rollen- und Migrationsprüfungen aus [ADR 0002](../../docs/adr/0002-database-roles.md). |

Die Tabellen beschreiben den fachlichen Vertrag. Der genaue Zuschnitt der Migrationen ist offen. R8-IV und R8-NO sind technische Entwürfe.

## Q72 · Neue Initialmigration

Das neue Modell setzt für seine Initialmigration eine leere Datenbank voraus. Die Migration enthält keinen Reset bestehender Datenbanken. DV7 gilt für spätere Strukturänderungen.

## Q67 · PostgreSQL mit JSONB-Schwerpunkt

**Charakterdokument**

Das Charakterdokument enthält die Grundlagen des Charakterbogens einschließlich der Stufenhistorie als JSONB in PostgreSQL und verweist auf Regeldefinitionen über stabile IDs.

Die Verwaltung der Figur bleibt relational. Q89 präzisiert die Aufteilung.

## Q89 · Fachliche Speichergrenzen

| ID | Bereich | Persistenz |
|---|---|---|
| PS-D1 | Charakteridentität | Relational in `app.characters` mit persönlichem Regelkontext gemäß Q210–Q211 |
| PS-D2 | Charakterbogen mit `origin`, Stufenhistorie, Antworten und gespeicherten Erwerben gemäß Q163 | JSONB in `app.characters.data` gemäß Q211 |
| PS-D3 | Inventareinträge und Behälter | Relational mit optionalen JSONB-Eigenschaften |
| PS-D4 | Individuelle Gegenstandsdefinitionen | Je ein Datensatz in `homebrew.entries` mit `type = item` und JSONB gemäß Q133 |
| PS-D5 | Persönliche Notizen | Je ein eigener Datensatz mit JSONB-Inhalt gemäß Q68–Q69 |
| PS-D6 | Späterer Spielstand | Separat, konkrete Struktur offen |
| PS-D7 | Allgemeine Regeldefinitionen | Versionierte JSON-Pakete gemäß Q122, ab LA-K in PostgreSQL importiert gemäß Q132 und Q135. |
| PS-D8 | Abgeleitete Charakterwerte | Zur Laufzeit berechnen gemäß BL5 |
| PS-D9 | Regelkontext und aktive Paketstände | Relational gemäß Q134.12 |
| PS-D10 | Bildmedien | Zielarchitektur gemäß Q215 mit relationalen Metadaten und S3-kompatiblem Objektspeicher |
| PS-D11 | Persönliche Lagerorte | Je Lagerort eine stabile ID, eine Figur und ein Name gemäß Q220 |

Der Abruf nach Q64 bleibt gemeinsam. Q71 regelt die Revisionen für Charakterdokument und Notizen, Q93 für Inventareinträge und eigene Gegenstandsdefinitionen.

## Q132 · Gemeinsame PostgreSQL-Datenbank mit getrennten Schemas

- **Q132-DP1** Je Umgebung nutzt Mira eine PostgreSQL-Datenbank mit den Schemas `compendium` für installierte Regelpakete, `homebrew` für eigene Definitionen und `app` für die Anwendungsdaten.
- **Q132-DP2** Git bleibt die maßgebliche Quelle der allgemeinen Kompendiumsinhalte.
- **Q132-DP3** Der Build liefert unveränderliche, versionierte JSON-Regelpakete gemäß Q122.
- **Q132-DP4** Ein separater Importer der Backend-Infrastruktur lädt die Paketdaten transaktional und wiederholbar in `compendium`.
- **Q132-DP5** Drizzle-Migrationen verwalten die Datenbankstruktur einschließlich der Schemas.
- **Q132-DP6** Im Zielbetrieb liest das Backend die installierten Regelpakete aus PostgreSQL. Die Anwendung erhält nur Lesezugriff auf `compendium`. F01 bleibt insgesamt lesend.
- **Q132-DP7** Das Kompendium bleibt unabhängig von PostgreSQL, Drizzle und Fastify.
- **Q132-DP8** Mehrere Paketversionen können gleichzeitig installiert sein. Q118 bestimmt die Auswahl je Figur.
- **Q132-DP9** Fachliche Ports kapseln die Persistierung.
- **Q132-DP10** Zusätzliche Datenbankserver und ein separater Kompendiumsdienst entfallen.

Q133 beschreibt das Tabellenmodell. Q135 legt den Import in LA-K fest.

## Q133 · Gemeinsame Tabellen je Herkunft

**Eintragsschema**

Ein Eintragsschema beschreibt die zulässige Struktur eines Eintragstyps und dient zur Prüfung der Daten zur Laufzeit.

- **GT1** Alle Eintragstypen teilen sich je Herkunft dieselbe Tabellenstruktur. Q134.6 trennt im Kompendium Identitäten, Fassungen und Paketzuordnungen. Eigene Definitionen liegen in `homebrew.entries`.
- **GT2** Identität, Typ und weitere gemeinsame Metadaten liegen in relationalen Spalten. `data` enthält die typenspezifischen Inhalte als JSONB.
- **GT3** `compendium.packages` unterscheidet installierte Paketstände gemäß Q118. Ein Kompendiumseintrag ist immer im Kontext des gewählten Paketstands aufzulösen.
- **GT4** Eigene Gegenstandsdefinitionen liegen in `homebrew.entries` mit dem Typ `item`. Für konkrete Gegenstände bleibt `app.items` zuständig.
- **GT5** `compendium.entry_references` und `homebrew.entry_references` enthalten die automatisch aus den Einträgen abgeleiteten erforderlichen Abhängigkeiten. Herkunftsreferenzen bleiben gemäß Q206 im JSONB. Maßgeblich bleibt der jeweilige Eintrag. Der Import beziehungsweise das Speichern aktualisiert die Beziehungen in derselben Transaktion.
- **GT6** Die fachlichen Eintragsschemas prüfen die Struktur je Typ gemäß Q126. Die Auflösung prüft zusätzlich Existenz und Typ der referenzierten Ziele.
- **GT7** Eigene Tabellen pro Eintragstyp erfordern einen konkreten fachlichen oder technischen Bedarf.

Q134.1 regelt die Erzeugung der Referenzen, Q134.5–Q134.7 deren Auflösung und Versionierung. Der Paketimport beginnt gemäß Q135 in LA-K.

## Q134.6 · CP14 – Getrennte Paket- und Eintragsversionen

**CP14a** benötigt T1 mit einer Prüfsumme für das gesamte Artefakt, stabile Identitäten T2, die benötigten Beziehungen T5–T7 und je Paket und Eintrags-ID genau eine unveränderliche Fassung. T3 und T4 dürfen dafür zunächst in einer Tabelle mit Paketbezug, ID, Hash und JSONB zusammenliegen. T7 bezieht sich dann auf diese paketgebundene Quellfassung. Die Auflösung darf niemals die zuletzt installierte Fassung als Ersatz wählen.

**CP14b** trennt T3 und T4 bei Bedarf physisch. Das Kompendium trennt stabile Identitäten, unveränderliche Inhalte und Paketzugehörigkeit. Damit können beliebig viele Paketstände dieselbe Fassung eines Eintrags nutzen. Q134.7 ersetzt die im Vergleich verwendete fortlaufende Revisionsnummer durch einen Inhalts-Hash.

| ID | Tabelle | Bedeutung |
|---|---|---|
| Q134.6-T1 | `compendium.packages` | Installierter Paketstand, eindeutig je Sammlung und Paketversion. |
| Q134.6-T2 | `compendium.entry_identities` | Stabile ID mit Typ und gegebenenfalls Edition. Die Fassungen von 2014 und 2024 haben eigene Identitäten. |
| Q134.6-T3 | `compendium.entry_versions` | Unveränderliche Fassung mit `data` als JSONB. Die Kombination aus Eintrags-ID und `content_hash` ist eindeutig. |
| Q134.6-T4 | `compendium.package_entries` | Ordnet jedem im Paket enthaltenen Eintrag genau eine Fassung seiner Identität zu. |
| Q134.6-T5 | `homebrew.entries` | Eigene Definitionen mit UUID und fortlaufender `revision` gemäß Q131. |
| Q134.6-T6 | `homebrew.entry_references` | Sichert erforderliche Abhängigkeiten per Fremdschlüssel auf eine Kompendiumsidentität oder eine eigene Definition. |
| Q134.6-T7 | `compendium.entry_references` | Erforderliche ausgehende Beziehungen gehören zur jeweiligen Quellfassung und verweisen auf die Identität des Ziels. |

Beim Laden wählt die Anwendung über die Paketzuordnungen des Regelkontexts die Paketstände und darüber die konkreten Zielfassungen. Ein Fremdschlüssel auf eine Identität sichert deren Existenz. Die Auflösung prüft zusätzlich, dass die Identität im gewählten Paketstand enthalten ist und den erwarteten Typ besitzt. Eine Änderung von Moonbeam allein erzeugt keine neue Fassung eines Merkmals, das weiterhin dieselbe Zauber-ID referenziert.

## Q134.5 · Zielherkunft in der Persistierung

- **RF1** Ein fachlicher Verweis in `data` enthält die vollständige Ziel-ID, etwa `spellId`. Ein zusätzliches Herkunftsfeld entfällt dort.
- **RF2** Kompendiumseinträge verweisen ausschließlich auf zulässige Paketbestände. Homebrew darf gemäß HB11–HB13 auch auf andere eigene Definitionen verweisen.
- **RF3** Die Auflösung nutzt die vollständige ID und den erwarteten Zieltyp aus dem Schema. Die Schreibweise der ID liefert keine Herkunftsinformation gemäß IR4.
- **RF4** Der Import beziehungsweise das Speichern hält für erforderliche Abhängigkeiten die ermittelte Zielherkunft in der abgeleiteten Referenztabelle gemäß GT5 fest. Die Herkunft der Quelle allein bestimmt die Herkunft des Ziels nicht.
- **RF5** Erforderliche Ziele müssen im zulässigen Bestand eindeutig und mit dem erwarteten Typ auflösbar sein. Fehlende, mehrdeutige oder falsch typisierte Ziele führen zu einem Validierungsfehler. Für die Verfügbarkeit einer Vorlage im aktiven Regelkontext gelten HR1–HR6 gemäß Q205.
- **RF6** Bei einem Kompendiumsziel bestimmt der Regelkontext gemäß Q118 den Paketstand. Verschiedene installierte Versionen derselben ID sind bei eindeutiger Paketauswahl zulässig.

Für [Q145](../character-sheet/character-basics.md) kennzeichnet das Speziesschema `data.creatureTypeId` als Verweis auf den Zieltyp `creature-type`. Die Referenzextraktion erfasst die Beziehung zur Typdefinition. API11 liefert die benötigte Definition mit der Spezies im gemeinsamen Abruf. In API7 genügt dafür die Spezieszuordnung OR1.

Bei den [Ressourcenreferenzen gemäß Q141.6](../resources/README.md) verweist nur `classId` in RS2 auf einen Eintrag. Das Schema kennzeichnet das Feld für die Referenzextraktion mit Zieltyp `class`. Die lokalen Schlüssel aus RS1 und RS2 sowie der Zauberplatzgrad aus RS3 erzeugen keine eigenen Eintragsverweise. Bei RS1 bleibt die Zuordnung zum gewährenden Exemplar gemäß API8 erhalten, auch wenn API11 die gemeinsame Definition nur einmal liefert.

Für den Schild des Mondes enthält `data.spells[0].spellId` die ID `core:spell:moonbeam:2024`. Die abgeleitete Beziehung führt zum Kompendium. Die konkrete Fassung von Moonbeam ergibt sich aus dem ausgewählten Stand von `core`. Ein Wechsel des Paketstands allein verändert die Homebrew-Definition nicht.

## Q206 · Herkunftsreferenzen ausschließlich als JSONB

Für HR2 bleibt `adaptation.sourceId` im JSONB-Feld `data` der angepassten Eintragsfassung. Für HR1 bleiben `sourceDefinitionId` und die Angaben zum Vorlagenstand gemäß HV5 als JSONB in den Homebrew-Metadaten gemäß Q134.4-SK4. Diese Herkunftsangaben sind die Ausnahme von GT2 für gemeinsame Metadaten. Sie erzeugen weder einen Fremdschlüssel zum Original noch einen Datensatz in `entry_references`. Eine zusätzliche Herkunftstabelle entfällt.

| ID | Zustand des Originals | Verhalten |
|---|---|---|
| HR7 | Installiert, im Regelkontext inaktiv | Der BFF bewahrt die Herkunftsangabe. Für die Anzeige stellt er keinen Link zum inaktiven Original bereit. |
| HR8 | In der Datenbank nicht vorhanden | Ein gemäß HR3 und HR4 geprüftes Paket kann ohne das Original importiert werden, sofern alle erforderlichen Abhängigkeiten vorliegen. Die Herkunftsangabe bleibt erhalten. |

Der BFF kann das Ziel bei Bedarf im aktiven Regelkontext auflösen. Wird es später verfügbar, ist dafür kein erneutes Schreiben der angepassten Definition nötig. Die Unterscheidung erfolgt pro Beziehung. Verweist zusätzlich eine erforderliche Beziehung auf dieselbe ID, gilt für diese Beziehung weiterhin RF5.

## Q71 · Dokumentversionierung

- **DV1** schema_version bezeichnet die Version der Dokumentstruktur.
- **DV2** revision bezeichnet den Änderungsstand des konkreten Dokuments.
- **DV3** created_at hält den Erstellungszeitpunkt fest.
- **DV4** updated_at hält den letzten Änderungszeitpunkt fest.
- **DV5** Charakterdokumente und einzelne Notizen unabhängig versionieren.
- **DV6** DV1–DV4 in relationalen Spalten speichern.
- **DV7** Strukturänderungen erhalten explizite Datenmigrationen.
- **DV8** Die Revision dient später als Grundlage für Synchronisation und Konflikterkennung.
- **DV9** Zunächst keine vollständige Änderungshistorie speichern.

## Q94 · Gegenstände, Benennung und gemeinsame Metadaten

Wiederverwendbare fachliche Definitionen tragen im TypeScript-Modell den Suffix `Definition`. Konkrete Objekte tragen ihren natürlichen fachlichen Namen, bei Bedarf mit Präzisierung wie `LearnedSpell`.

**Gegenstand (`Item`)**

Ein `Item` ist ein konkretes Exemplar oder ein Stapel mit eigener Identität und verweist auf eine `ItemDefinition`. In F01 bildet es einen Inventareintrag der Figur ab.

- **GI1** Allgemeine Gegenstandsdefinitionen stammen aus dem in LA-K importierten Paket gemäß Q66 und Q135.
- **GI2** Eigene Gegenstandsdefinitionen liegen gemäß Q133 in `homebrew.entries` mit `type = item`.
- **GI3** Die Tabelle `app.items` speichert konkrete Gegenstände einschließlich Stapeln und Behältern.
- **GI4** Ein `Item` verweist über eine stabile ID eindeutig auf seine `ItemDefinition` und hält seinen individuellen Zustand gemäß ST1–ST4 fest.
- **GI5** Die Definition wird beim Anlegen eines Exemplars nicht in dessen Datensatz kopiert.
- **GI6** Für `app.items` und `homebrew.entries` gelten die gemeinsamen Metadatenkonventionen aus MD1–MD10. Diese ergänzen Q71 und Q93.

| ID | Spalte | PostgreSQL-Typ | Bedeutung |
|---|---|---|---|
| MD1 | `id` | `uuid` | Stabile Identität des Datensatzes |
| MD2 | `created_at` | `timestamptz` | Erstellungszeitpunkt |
| MD3 | `updated_at` | `timestamptz` | Zeitpunkt der letzten Änderung |
| MD4 | `revision` | `bigint` | Änderungsstand des Datensatzes |
| MD5 | `schema_version` | `integer` | Strukturversion bei versionierten JSONB-Dokumenten |

- **MD6** Die Zeitstempel werden serverseitig vergeben.
- **MD7** Jede tatsächliche Änderung eines Datensatzes erhöht dessen `revision` und aktualisiert dessen `updated_at` atomar.
- **MD8** Die spätere Konflikterkennung verwendet `revision`.
- **MD9** Das Berechnen abgeleiteter Werte lässt die Metadaten unverändert.
- **MD10** Die Drizzle-Infrastruktur definiert die gemeinsamen Spalten wiederverwendbar.
