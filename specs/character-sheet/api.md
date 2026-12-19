# SP02 · Lesevertrag und Medien

[F01](README.md) · [Speichergrenzen](../persistence/README.md) · [Abnahme CT14, CT16, CT17, CT21](testing.md)

Der gemeinsame Abruf versorgt alle acht Ansichten mit denselben Daten. [ADR 0008](../../docs/adr/0008-character-read.md) beschreibt die Abgrenzung zwischen BFF, Adapter und Anzeige.

## Vertrag ab LA1

`GET /api/character` liefert die synthetische Figur. Ab LA1 ersetzt die neue Antwort den [W03-Summenvertrag ID03](../2026-12-14_W03_character-play-view.md). Die gespeicherte Charakter-UUID bleibt intern. Fachliche Referenzen in der Antwort müssen innerhalb ihres Zieltyps eindeutig auflösbar sein. Bilder lädt der Browser separat. Die Regeln für fehlende Figuren und technische Fehler aus W03/ID05 bleiben erhalten.

| ID | Fachlicher Abschnitt | Inhalt und Invariante |
|---|---|---|
| API7 | Figur | Identität, Basisattribute, Charakterherkunft mit `origin.creationRules`, Spezies, Hintergrund und ihren jeweiligen Entscheidungen gemäß [Q142 und Q151](character-basics.md), erworbene Fähigkeiten, geordnete Stufen mit eigener UUID, Klasse, Editionsvariante, TP-Würfen und ursprünglichem Ausgleich gemäß Q15–Q21, Q159, Q162 und Q180–Q181 |
| API8 | Besitz | Je Exemplar oder Stapel ein Eintrag mit Herkunft der Definition, Zustand, optionalem Eigennamen und direkter Zuordnung gemäß Q220. Jede benötigte Definition und jeder persönliche Lagerort ist einmal enthalten. |
| API9 | Zauber und Ressourcen | Quellen verbinden Zauber, Vorbereitung, Kosten und Kapazitätsgrundlagen über Referenzen. Die Favoriten der Figur verweisen gemäß Q224–Q225 auf Zauber, konkrete Quelle und Gewährung. Gemeinsame Vorräte erscheinen nur einmal. |
| API10 | Profil und Notizen | Optionale persönliche Angaben unter anderem in `appearance` mit `heightCm`, `weightKg` und `description` gemäß [Q148–Q149](profile.md), stabile Verweisziele und strukturierte Inhalte. Die Testfigur enthält ausschließlich synthetische Beispiele. |
| API11 | Definitionen | Nur zur Auswertung und Anzeige benötigte Varianten. Abgeleitete Summen wie RK und maximale TP werden im Frontend ermittelt. |

Die Tabelle beschreibt fachliche Gruppen. Der OpenAPI-Vertrag legt pro Abschnitt die konkreten Feldnamen, Pflichtfelder und Typen fest. Der manuelle Fetch-Client prüft die Antwort einschließlich verschachtelter Pflichtdaten. Ein Vertragsfehler folgt dem technischen Fehlerpfad. Die Anwendung ergänzt keine erfundenen Standardwerte.

### Integrität und Zuständigkeit

PostgreSQL sichert relationale Zuordnungen und die Rechte von `mira_app`. Der Backend-Adapter prüft Referenzen in JSONB und auf lokale Definitionen. Für Herkunftsreferenzen gelten HR1–HR6 gemäß Q205. Für gelöschte redaktionelle Verweisziele gilt VT4. Zur Berechnung benötigte Regeldefinitionen müssen dagegen vollständig auflösbar sein. Die Referenzprüfungen laufen auch gegen den Seed.

Das Backend führt die getrennten Datensätze für den gemeinsamen Abruf zusammen. Weder der API-Client noch die Vue-Komponenten verwenden Drizzle-Typen. Die öffentliche Schnittstelle bleibt unabhängig vom Tabellenlayout.

## Q64 · Gemeinsamer Abruf

- **DL1** Ein Request für sämtliche strukturierten Charakterdaten.
- **DL2** Nur die tatsächlich benötigten Regeldefinitionen mitliefern.
- **DL3** Bilder separat über ihre URLs laden.
- **DL4** Beim Wechsel der Ansicht und bei der Detailnavigation den geladenen Charakter und das gemeinsame Berechnungsergebnis gemäß Q114 wiederverwenden.
- **DL5** Pinia Colada für Serverdaten verwenden.
- **DL6** Vor einer Aufteilung Antwortgröße und Ladezeit prüfen.

## Q65 · API-Antwort

- **API1** Charakterbezogene Daten fachlich gruppieren.
- **API2** Jede benötigte wiederverwendbare Regeldefinition nur einmal übertragen.
- **API3** Beziehungen zwischen eigenständigen Einträgen über stabile IDs ausdrücken.
- **API4** Einfache Werte direkt einbetten.
- **API5** Der Frontend-Adapter übersetzt die API-Antwort in das interne Fachmodell.
- **API6** OpenAPI bleibt der verbindliche Schnittstellenvertrag.

## Q215 · Zielarchitektur für Bilder

Die Bilddateien liegen im Zielbetrieb in einem S3-kompatiblen Objektspeicher. PostgreSQL hält die zugehörigen Metadaten in `app.media`. Die Tabelle enthält die stabile UUID `id`, den internen Objektschlüssel `storage_key`, den Medientyp `content_type` sowie `created_at` und `updated_at`. Der Backend-Adapter kapselt den Zugriff auf den Speicher.

| ID | Bild | Optionale Referenz in PS-D2 |
|---|---|---|
| PR1a | Charakterporträt | `portraitId` an der Figur |
| PR1b | Ganzkörperillustration | `illustrationId` an der Figur |
| [BE6](profile.md) | Porträt einer Beziehung | `portraitId` am jeweiligen Beziehungseintrag |

Die Referenzen enthalten die UUID des Mediums. Die Bilddateien, internen Objektschlüssel und Auslieferungs-URLs bleiben außerhalb des Charakterdokuments. Der Browser lädt die Bilder gemäß DL3 separat über URLs. Die Anzeigedaten bleiben außerhalb der Eingaben für die Mechanics. Ein Bild-Upload gehört gemäß P17 weiterhin nicht zum lesenden Umfang von F01.

## Q216 · Bilddateien in F01

Der F01-Seed legt für die verwendeten synthetischen Bilder aus `examples/mondwacht/bilder/` stabile UUIDs und die Metadaten gemäß PS-D10 in `app.media` an. Das Backend liefert die zugehörigen Dateien in allen F01-Umgebungen mit. Die Anwendungsschicht definiert den lesenden Port `MediaStorage`. Der Adapter `FileSystemMediaStorage` liest die Dateien anhand des internen `storage_key` aus dem dafür vorgesehenen Verzeichnis.

Der BFF ordnet eine Medien-ID der gespeicherten Datei und ihrem `content_type` zu. Die Vue-Komponenten erhalten für PR1a, PR1b und BE6 die aufbereiteten Bild-URLs. Direkte Importe dieser Bilder in den Komponenten entfallen. Rein dekorative Hintergrundbilder bleiben Frontend-Assets.

Beim späteren Wechsel zu `S3MediaStorage` bleiben die Medien-IDs, PS-D2 und der API-Vertrag erhalten. F01 benötigt weder einen Bucket noch Schreibzugriff auf die Bilddateien.

## Q217 · Separater Bildabruf über die Medien-ID

`GET /api/character` liefert für PR1a, PR1b und BE6 die optionalen UUIDs gemäß Q215. Die Antwort enthält weder Bild-URLs noch interne Speicherschlüssel. Der Frontend-Adapter bildet gemäß API5 für jede vorhandene Referenz die URL `/api/media/{mediaId}`. Fehlt die Referenz, entfällt der Abruf.

Der Browser lädt das Bild gemäß DL3 über `GET /api/media/{mediaId}`. Der BFF prüft bei jedem Abruf den Zugriff auf das konkrete Medium. Für F01 sind ausschließlich die der synthetischen Referenzfigur zugeordneten Bilder freigegeben. Der BFF liest das Bild über `MediaStorage` und liefert die Bilddaten mit dem in `app.media.content_type` hinterlegten Medientyp. API6 umfasst beide Endpunkte.

Die URL bleibt beim Wechsel des Speicheradapters stabil. Eine spätere Weiterleitung auf eine kurzlebige signierte URL wäre am Medienendpunkt möglich. Die gemäß DL4 wiederverwendeten Charakterdaten bleiben davon unabhängig.
