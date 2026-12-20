# SP02 · Lesevertrag

[F01](README.md) · [Speichergrenzen](../persistence/README.md) · [Abnahme CT14, CT16, CT17, CT21](testing.md)

Im vollständigen Ausbau versorgt der gemeinsame Abruf alle acht Ansichten mit denselben Daten. [ADR 0008](../../docs/adr/0008-character-read.md) beschreibt die Abgrenzung zwischen BFF, Adapter und Anzeige.

## Vertrag ab LA1

Der Abruf liefert die fest konfigurierte synthetische Figur ohne Benutzerbezug. Der [OpenAPI-Vertrag](../openapi.json) legt `GET /api/character` fest. Ab LA1 ersetzt die neue Antwort den [W03-Summenvertrag ID03](../2026-12-14_W03_character-play-view.md). Die gespeicherte Charakter-UUID bleibt intern. Fachliche Referenzen in der Antwort müssen innerhalb ihres Zieltyps eindeutig auflösbar sein. Bilder lädt der Browser separat. Die Regeln für fehlende Figuren und technische Fehler aus W03/ID05 bleiben erhalten.

| ID | Fachlicher Abschnitt | Inhalt und Invariante |
|---|---|---|
| API7 | Figur | Identität, Basisattribute, Charakterherkunft mit `origin.creationRules`, Spezies, Hintergrund und ihren jeweiligen Entscheidungen gemäß [Q142 und Q151](character-basics.md), erworbene Fähigkeiten, geordnete Stufen mit eigener UUID, Klasse, Editionsvariante, TP-Würfen und ursprünglichem Ausgleich gemäß Q15–Q21, Q159, Q162 und Q180–Q181 |
| API8 | Besitz | Je Exemplar oder Stapel ein Eintrag mit Herkunft der Definition, Zustand, optionalem Eigennamen und direkter Zuordnung gemäß Q220. Jede benötigte Definition und jeder persönliche Lagerort ist einmal enthalten. |
| API9 | Zauber und Ressourcen | Quellen verbinden Zauber, Vorbereitung, Kosten und Kapazitätsgrundlagen über Referenzen. Die Favoriten der Figur verweisen gemäß Q224–Q225 auf Zauber, konkrete Quelle und Gewährung. Gemeinsame Vorräte erscheinen nur einmal. |
| API10 | Profil und Notizen | Optionale persönliche Angaben unter anderem in `appearance` mit `heightCm`, `weightKg` und `description` gemäß [Q148–Q149](profile.md), stabile Verweisziele und strukturierte Inhalte. Die Testfigur enthält ausschließlich synthetische Beispiele. |
| API11 | Definitionen | Nur zur Auswertung und Anzeige benötigte Varianten. Abgeleitete Summen wie RK und maximale TP werden im Frontend ermittelt. |

Die Tabelle beschreibt den Ausbau bis LA12. LA1 benötigt aus API7, API8 und API11 nur die Eingaben und Quellen für Q105 sowie optionale [Bild-IDs](../media/README.md). API9 und API10 folgen mit den jeweiligen Ansichten. Ein Abruf ändert keine Daten. Der OpenAPI-Vertrag legt pro Abschnitt die konkreten Feldnamen, Pflichtfelder und Typen fest. Der manuelle Fetch-Client prüft die Antwort einschließlich verschachtelter Pflichtdaten. Ein Vertragsfehler folgt dem technischen Fehlerpfad. Die Anwendung ergänzt keine erfundenen Standardwerte.

### LA1 · Antwort und Fehler

**HTTP5 · Wertebereich und Gegenstände** Alle Zahlwerte sind ganze Zahlen zwischen −9 007 199 254 740 991 und 9 007 199 254 740 991 einschließlich. Engere Mindestwerte im OpenAPI-Vertrag gelten weiterhin. Bei Gegenständen bestimmt die Herkunft die Metadaten. Eine eigene Definition hat eine UUID ohne Editionsfeld, eine Paketdefinition eine Eintrags-ID mit Edition. Beide erlauben dieselben fachlichen Varianten gemäß HB14, entweder eine RK-Formel mit optionalem Bonus oder einen Bewegungsbonus. Die Zauberliste bleibt in LA1 leer.

| ID | Antwort | Inhalt |
|---|---|---|
| HTTP1 | 200 | `character`, `items` und `definitions` gemäß API7, API8 und API11. Bei der ersten Stufe fehlen beide TP-Felder, danach sind Wurf und Ausgleich einschließlich 0 Pflicht. |
| HTTP2 | 404 | Nur `code: character_missing` bestätigt, dass die Figur fehlt. |
| HTTP3 | 503 | `code: source_unavailable` bei nicht verfügbarer Datenquelle. |
| HTTP4 | 500 | `code: character_invalid` bei widersprüchlichem Bestand oder nicht auflösbarem Pflichtverweis. Dazu zählen mehrere gleichzeitig angelegte Rüstungen mit eigener Formel gemäß [Q184-LA1](../mechanics/basic-stats.md). |

Die Operation benötigt keine Parameter. Der BFF liest die fest konfigurierte Figur einschließlich Inventar und Regelkontext in einer gemeinsamen schreibgeschützten Transaktion. Der Fetch-Client behandelt ungültige Erfolgsantworten als Vertragsfehler und bewahrt Abbrüche als eigene Fehlerart.

**HTTP6 · Fehler am Feature-Port** Der Adapter unterscheidet Netzwerkfehler (`network`), Nichtverfügbarkeit (`unavailable`), ungültiges JSON (`decode`), Vertragsverletzungen (`contract`) und den gemeldeten Integritätsfehler (`integrity`). Nur 404 mit `character_missing` ergibt `missing` und entfernt die bisherigen Werte. Nach einem technischen Fehler bleibt der letzte Stand gekennzeichnet. Die Frist von 60 Sekunden für automatische Abrufe gilt auch nach Fehlern. Erneutes Öffnen und manuelle Wiederholung sind sofort möglich.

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
