# Charakterdokument, Erwerbe und Quellen

[Speichergrenzen](README.md) · [Regelkontext](rule-context.md) · [Lesevertrag](../character-sheet/api.md) · [Prüffälle](testing.md)

Die Charakterzeile enthält die dauerhaften Eingaben für die Berechnung. Für den Aufbau einer Definition gelten die [Eintragsschemas](../compendium/schema.md). Der Pfad verschachtelter Gewährungen aus Q226 ist ein technischer Entwurf.

## Q211 · Charakteridentität und Charakterdokument in einer Tabelle

`app.characters` enthält je Figur eine Zeile für PS-D1 und PS-D2. Die Spalten der Charakteridentität und das JSONB-Dokument teilen sich die Revision gemäß Q71. Der Name steht ausschließlich in `name`. API7 erhält ihn aus dieser Spalte.

| ID | Spalte | PostgreSQL-Typ | Aufgabe |
|---|---|---|---|
| Q211-CH1 | `id` | `uuid` | Primärschlüssel der Figur |
| Q211-CH2 | `rule_context_id` | `uuid` | Persönlicher Regelkontext gemäß Q210, `NOT NULL` und `UNIQUE` |
| Q211-CH3 | `name` | `text` | Name der Figur |
| Q211-CH4 | `data` | `jsonb` | Verpflichtendes Charakterdokument gemäß Q163 |
| Q211-CH5 | `schema_version` | `integer` | Strukturversion von `data` |
| Q211-CH6 | `revision` | `bigint` | Gemeinsamer Änderungsstand der Figur und ihres Dokuments |
| Q211-CH7 | `created_at` | `timestamptz` | Erstellungszeitpunkt |
| Q211-CH8 | `updated_at` | `timestamptz` | Zeitpunkt der letzten Änderung der Zeile |

Eine spätere Namensänderung und eine Änderung des Dokuments betreffen denselben Revisionsstand. Änderungen an Inventareinträgen, Notizen und den Inhalten des Regelkontexts behalten ihre eigenen Revisionen. Die Neuberechnung von Werten gemäß PS-D8 verändert die Charakterzeile nicht.

## Q212 · Fachliche Spalten der Charakterzeile

Für F01 bleibt `name` neben der Identität, der persönlichen Kontextzuordnung und den Metadaten die einzige eigenständige fachliche Spalte in `app.characters`. Die Tabelle aus Q211 ist damit für F01 vollständig.

| ID | Eigenschaft | Ablage |
|---|---|---|
| CF1 | Name | `app.characters.name` |
| CF2 | Persönlicher Regelkontext | `app.characters.rule_context_id` gemäß Q210 |
| CF3 | Besitzer | Spätere relationale Zuordnung außerhalb von F01 |
| CF4 | Kampagnenmitgliedschaft | Spätere relationale Zuordnung außerhalb von F01 |
| CF5 | Basisattribute | JSONB-Dokument PS-D2 |
| CF6 | Spezies und Hintergrund | `origin` in PS-D2 |
| CF7 | Klassen und Unterklassen | Stufenhistorie in PS-D2 gemäß Q162 und Q199 |
| CF8 | Gesinnung | Optionales Feld `alignment` im JSONB-Dokument PS-D2 gemäß Q213 |
| CF9 | Persönliche Angaben | PS-D2 |
| CF10 | Porträt und Ganzkörperillustration | Optionale Medien-IDs in PS-D2 gemäß Q215 |
| CF11 | Gesamtstufe | Aus der Stufenhistorie abgeleitet |
| CF12 | RK, maximale TP, Initiative und weitere abgeleitete Werte | Zur Laufzeit gemäß PS-D8 berechnet |
| CF13 | Zauberfavoriten | `favoriteSpells` in PS-D2 gemäß Q224 |

Die Anwendung kann ID und Namen direkt abfragen. Für eine spätere Erweiterung der relationalen Spalten gelten die Kriterien DB1–DB7. Die unabhängigen Speichergrenzen für Inventar, Notizen und Regelkontext bleiben bestehen.

## Q163 · Charakterdokument als Aggregat

- **Q163-PG4** Stufen, Antworten und Erwerbe der Figur bleiben gemeinsam in PS-D2. Sie werden zusammen geladen und teilen sich die Revision gemäß Q71.
- **Q163-PG5** UUIDs im Dokument identifizieren einzelne Stufen und gespeicherte Erwerbe dauerhaft. Eine UUID allein erfordert keine eigene Tabelle.
- **Q163-PG6** Der Backend-Adapter prüft Eindeutigkeit innerhalb des jeweiligen Zieltyps und erforderliche Referenzen im Kontext der Figur. Doppelte IDs dürfen beim Aufbau eines Index keinen vorhandenen Eintrag überschreiben. Die Ausnahmen für Herkunftsverweise und VT4 bleiben bestehen.
- **Q163-PG7** Backend, Mechanics und Frontend-Anwendungsschicht dürfen für ihre jeweilige Aufgabe temporäre Indizes im Speicher aufbauen. Sie gelten für den jeweiligen Datenstand, werden weder persistiert noch übertragen und ändern die Importgrenzen für Vue-Komponenten nicht.
- **Q163-PG8** Die Speichergrenzen werden bei konkretem Bedarf erneut bewertet. Eine vollständige relationale Modellierung bleibt möglich.

| ID | Anlass zur Neubewertung | Beispiel |
|---|---|---|
| DB1 | Eigener Lebenszyklus | Gegenstand wechselt den Besitzer |
| DB2 | Unabhängige Bearbeitung und Revision | Einzelne Notiz |
| DB3 | Stark wachsender Umfang | Späteres Änderungsprotokoll |
| DB4 | Abfragen über mehrere Figuren | Kampagneninventar |
| DB5 | Verbindliche relationale Zuordnung | Kampagnenzugehörigkeit |
| DB6 | Häufige unabhängige Änderungen | Laufende TP im späteren Spielstand |
| DB7 | Gemessene Leistungsprobleme | Hohe Ladezeiten bei großen Dokumenten gemäß DL6 |

## Q153 · Zuordnung der Herkunftswahlen

Die Quelle der Wahl bestimmt den Speicherort im Charakterdokument. Die Voraussetzungen für EC2 und EC3 werden einzeln geprüft.

| ID | Quelle der Wahl | Speicherort | Beispiel |
|---|---|---|---|
| QS1 | Erschaffungsregeln | `origin.selections` | `abilityScoreIncrease` aus EC2 oder `originFeat` aus EC3 |
| QS2 | Spezies | `origin.species.selections` | Wahl einer Abstammung gemäß Q143 |
| QS3 | Hintergrund | `origin.background.selections` | `abilityScoreIncrease` der Wegfinderin bei Mira (EK3) |

Bei EK5 mit einem älteren Hintergrund ohne Attributserhöhungen und ohne Talent liegen beide ergänzenden Antworten in QS1. Gewährt ein Hintergrund ein festes Talent, entfällt die Wahl aus EC3. Entscheidungen innerhalb des Talents gehören zum jeweiligen Erwerb.

## Q153.1 · Lokale Identität einer Wahl

Eine `Choice` legt die Wahlmöglichkeiten fest. Eine `Selection` hält die getroffene Entscheidung fest. Der sprechende `choiceKey` identifiziert die Wahl innerhalb ihrer Definition oder der zuständigen Erschaffungsregeln gemäß Q123-IM2. Er bleibt bei Übersetzung und Umsortierung stabil. Andere Definitionen dürfen denselben Schlüssel verwenden.

Die Zuordnung einer Entscheidung umfasst die konkrete Quelle und den lokalen Schlüssel gemäß Q161. Erhält eine Figur dasselbe Talent zweimal, bleiben die Entscheidungen beider Erwerbe getrennt. Für die Identität des Erwerbs gilt Q154.

## Q153.2 · Persistierung der Entscheidungen als Objekt

Innerhalb der jeweiligen Zuordnung ist `selections` ein JSON-Objekt. Der Eigenschaftsname entspricht dem unveränderten Schlüssel der Wahl. Der Wert enthält die fachliche Antwort und wiederholt den Schlüssel nicht. Eine Mehrfachwahl kann mehrere ausgewählte Werte in einer Antwort enthalten.

## Q153.3 · Schreibweise lokaler Schlüssel

Feste JSON-Felder und sämtliche lokalen fachlichen Schlüssel verwenden `camelCase`. Definition, Verweis und gespeicherte Entscheidung verwenden jeweils exakt denselben Schlüssel. Beispielsweise wird die Antwort zur Wahl mit `key` gleich `originFeat` unter `selections.originFeat` abgelegt. Das Feld `featId` darin enthält die vollständige Eintrags-ID gemäß NR3. Beim Lesen und Schreiben entfällt eine Umwandlung der Schlüssel.

| ID | Verwendung | Beispiel |
|---|---|---|
| NK6 | Festes JSON-Feld | `creationRules` |
| NK7 | Lokaler Wahlschlüssel | `originFeat`, `elvenLineage`, `spellcastingAbility` |
| NK8 | Lokaler Ressourcenschlüssel | `moonPoints`, `focusPoints` |
| NK9 | Lokaler Ressourceneingang und zugehörige Bindung | `spellEnergy` |
| NK10 | Globaler Eintragsschlüssel | `core:feat:magic-initiate:2024` |
| NK11 | Eintragstyp | `damage-type` |

## Q154 · Identität des konkreten Erwerbs

Jeder gemäß Q157 gespeicherte Erwerb eines Talents oder Merkmals erhält einmalig eine eigene UUID im Feld `id`. Die Anwendungsschicht stellt sie beim Anlegen bereit. Das Charakterdokument (PS-D2) speichert sie dauerhaft. API7 überträgt sie unverändert. Die Mechanics erhalten die ID als Eingabe und erzeugen bei der Auswertung keine UUIDs. Die Eintrags-ID der Definition und die lokalen Wahlschlüssel bleiben unverändert.

| ID | Bedeutung | Beispiel |
|---|---|---|
| EI1 | Definition im Kompendium | `core:feat:magic-initiate:2024` |
| EI2 | Gespeicherter Erwerb | UUID je Erwerb |
| EI3 | Wahl innerhalb der Definition | `spellcastingAbility` |
| EI4 | Zuordnung einer Antwort innerhalb eines Erwerbs | Erwerbs-ID und lokaler Wahlschlüssel |

Ist der Erwerb selbst die Quelle eines Vorrats gemäß RS1, unterscheiden sich die Vorräte zweier Erwerbe auch bei identischem Ressourcenschlüssel. Die Bindung an einen gemeinsamen Vorrat gemäß RS2–RS4 bleibt möglich.

## Q155 · Erwerbe in der gewährenden Quelle

Im Charakterdokument liegt jeder gespeicherte Talent- oder Merkmalserwerb direkt bei seiner gewährenden Quelle. Erhält eine Figur dasselbe Talent zweimal, etwa einmal durch den Hintergrund (ER1) und einmal beim Stufenaufstieg (ER2), liegt ER1 beim Hintergrund und ER2 bei der gewährenden Charakterstufe. Jeder gespeicherte Erwerb behält seine UUID gemäß Q154 und seine eigenen `selections`. Die Einbettung stellt die Herkunft dar. Eine zusätzliche zentrale Sammlung mit Herkunftsverweisen entfällt.

Für die gemeinsame Auswertung kann `character-mechanics` die Erwerbe aus den Quellen zusammenführen. Q157 bestimmt, welche Gewährungen einen gespeicherten Erwerb benötigen.

## Q156 · Metadaten von Entscheidungen und Erwerben

- **SM1** Eine `Selection` enthält ausschließlich die fachliche Antwort auf eine Wahl.
- **SM2** Der gespeicherte Erwerb behält seine UUID gemäß Q154. Er enthält keine eigenen technischen Zeitstempel oder Angaben zum bearbeitenden Benutzer.
- **SM3** Für das Charakterdokument gelten `created_at`, `updated_at` und `revision` gemäß Q71. Diese Angaben beziehen sich auf das gesamte Dokument.
- **SM4** Die Bearbeitungshistorie und die Zuordnung von Änderungen zu Bearbeitungssitzungen bleiben einem späteren Ausbau vorbehalten.

## Q157 · Gespeicherte Erwerbe und abgeleitete Gewährungen

Jede getroffene `Selection` bleibt bei ihrer Quelle gespeichert. Eine Attributswahl des Hintergrunds gehört beispielsweise unmittelbar zu QS3. Sie erzeugt keinen eigenen Erwerb. Wählt die Figur ein Talent oder Merkmal oder trifft sie innerhalb eines gewährten Talents oder Merkmals eine Wahl, wird der zugehörige Erwerb mit seiner UUID gespeichert. Mehrere Antworten desselben Erwerbs teilen sich diese Identität.

Auch ohne Wahl braucht ein Erwerb eine UUID, wenn er individuellen Zustand trägt oder dauerhaft eigenständig referenziert werden muss. Für rein abgeleitete Gewährungen genügen die konkrete Quelle und der stabile lokale Schlüssel der Gewährung. Die Mechanics ermitteln die Wirkung aus den Regeln und den Daten der Figur.

| ID | Fall | Gespeicherter Erwerb |
|---|---|---|
| Q157-PE1 | Automatisch gewährtes passives Merkmal ohne eigenen Zustand oder dauerhaften Verweis | Nein |
| Q157-PE2 | Dunkelsicht durch die Spezies gemäß D1 | Nein |
| Q157-PE3 | Automatischer Initiativebonus | Nein |
| Q157-PE4 | Merkmal mit gewähltem Attribut | Ja |
| Q157-PE5 | Beim Stufenaufstieg gewähltes Talent | Ja |
| Q157-PE6 | Fest gewährtes Talent mit individueller Zauberauswahl | Ja |
| Q157-PE7 | Merkmal mit eigenem, individuell verfolgtem Vorrat | Ja |
| Q157-PE8 | Merkmal mit dauerhaftem eigenständigem Verweis | Ja |

Der Zugriff auf einen bereits vorhandenen gemeinsamen Vorrat allein erfordert keinen eigenen Erwerb. Die Erfassung des laufenden Verbrauchs bleibt außerhalb von F01.

## Q158 · Gewählter Erwerb als Antwort

Bei der Wahl eines Talents oder Merkmals enthält der Wert unter dem lokalen Wahlschlüssel direkt den Erwerb. Dessen `id` gemäß Q154 identifiziert den Erwerb. Die Auswahl selbst erhält keine weitere UUID. Die Eintrags-ID und etwaige innere Entscheidungen stehen im selben Objekt. Eine zweite Ablage oder ein Verweis über `acquisitionId` entfällt.

| ID | Wahl | Antwort |
|---|---|---|
| SA1 | Attribut | Gewähltes Attribut |
| SA2 | Attributserhöhungen | Direkte Zuordnung von Attribut zu Erhöhung gemäß Q164 |
| SA3 | Talent | `FeatAcquisition` |
| SA4 | Merkmal | `FeatureAcquisition` |
| SA5 | Mehrere Talente | `FeatAcquisition[]` mit eigener UUID je Erwerb |
| SA6 | Unterklasse | ID der gewählten Unterklassendefinition unter `selections.subclass` gemäß Q199 |

Bei EC3 bezeichnet `origin.selections.originFeat.featId` das gewählte Talent. Die Wahl des Zauberattributs innerhalb dieses Talents liegt beispielsweise unter `origin.selections.originFeat.selections.spellcastingAbility`. Für ein fest gewährtes Talent mit inneren Entscheidungen gemäß Q157-PE6 entfällt die äußere Talentwahl.

## Q159 · TP-Wurf als Feld der Charakterstufe

Im Charakterdokument und in API7 enthält jede Charakterstufe ab Stufe 2 das ganzzahlige Feld `hitPointRoll` direkt am Stufeneintrag. Es enthält ausschließlich den gewürfelten Wert vor allen Modifikatoren. Das gilt auch beim Einstieg in eine weitere Klasse. Auf Charakterstufe 1 fehlt das Feld gemäß Q16.

Der Wurf gehört zur Stufenhistorie gemäß Q17. Er benötigt weder einen Eintrag in `selections` noch einen Erwerb oder eine UUID. Die Klasse bestimmt den Würfeltyp. `character-mechanics` berücksichtigt gemäß [Q15](../character-sheet/character-basics.md) und [Q178–Q179](../mechanics/basic-stats.md) den aktuellen wirksamen Modifikator je Stufe und den ursprünglichen Ausgleich auf Basis des damals maßgeblichen dauerhaften Attributs gemäß Q182. Der gespeicherte Wurf bleibt unverändert.

## Q180 · Gespeicherter Ausgleich für den TP-Mindestzuwachs

`character-mechanics` ermittelt den Ausgleich beim Aufstieg gemäß Q178 und Q179. PS-D2 speichert den Ausgleich als nichtnegative Ganzzahl `hitPointRollAdjustment` am Stufeneintrag neben dem unveränderten `hitPointRoll`. API7 überträgt ihn mit der Stufe. Bei HP2 betragen Wurf und Ausgleich jeweils 1. Der damalige KON-Modifikator und die maximalen TP werden dafür nicht gespeichert.

Der Ausgleich ist ein historischer Wert. Spätere Änderungen an Konstitution, Ausrüstung oder Mindestzuwachs lassen ihn unverändert. F01 liest die Stufenhistorie der synthetischen Figur. Der spätere Aufstieg erfordert weiterhin nur den manuell eingegebenen TP-Wurf als TP-Angabe.

### Q180.1 · Benennung des TP-Ausgleichs (NA5)

`hitPointRoll` enthält den unveränderten Wurf. `hitPointRollAdjustment` enthält ausschließlich den beim Aufstieg erforderlichen Ausgleich zum Mindestzuwachs. Der aktuelle Attributsmodifikator gemäß Q182 fließt separat in die Berechnung ein.

## Q181 · Pflichtfelder für TP je Charakterstufe

Für PS-D2 und API7 zählt die Position in der geordneten Stufenhistorie der Figur. Auch die erste Stufe einer weiteren Klasse ist eine spätere Charakterstufe.

| ID | Feld | Charakterstufe 1 | Ab Charakterstufe 2 |
|---|---|---|---|
| HF1 | `hitPointRoll` | Entfällt | Pflichtfeld mit dem ursprünglichen Wurf gemäß Q159 |
| HF2 | `hitPointRollAdjustment` | Entfällt | Pflichtfeld mit dem ursprünglichen Ausgleich gemäß Q180, einschließlich `0` |

Auf der Startstufe fehlen beide Felder. Bei allen weiteren Stufen wird ein Ausgleich von null ausdrücklich als Zahl `0` gespeichert und übertragen. Fehlende Pflichtwerte oder `null` sind ungültig.

## Q160 · Fest gewährte Erwerbe mit individuellem Speicherbedarf

Die gewährende Quelle unterscheidet zwei Arten der Ablage. Für beide gilt die lokale Schreibweise aus Q153.3.

| ID | Feld | Zuordnung |
|---|---|---|
| GA1 | `selections` | Der lokale Wahlschlüssel bezeichnet die Antwort. Bei einer Talent- oder Merkmalswahl enthält sie direkt den Erwerb gemäß Q158. |
| GA2 | `acquisitions` | Der lokale Schlüssel der festen Gewährung bezeichnet den zugehörigen Erwerb, sofern Q157 dessen Speicherung erfordert. |

Gewährt der Hintergrund das Talent fest, liegt der Erwerb beispielsweise unter `origin.background.acquisitions.originFeat`. Seine eigene Wahl des Zauberattributs liegt darin unter `selections.spellcastingAbility`. Für ein gemäß EC3 gewähltes Talent bleibt es bei `origin.selections.originFeat`. Jeder Erwerb steht genau einmal bei seiner Quelle. Rein abgeleitete Gewährungen bleiben außerhalb beider Sammlungen.

## Q198 · Getrennte Quellen für Klasse und Unterklasse

Im selben Stufeneintrag können Klasse und Unterklasse gleichnamige Entscheidungen und feste Gewährungen haben. Für die Zuordnung zählen die UUID der Charakterstufe gemäß Q162, die Quelle innerhalb der Stufe und der lokale Schlüssel gemäß Q197.

| ID | Quelle | Antworten | Gespeicherte feste Erwerbe |
|---|---|---|---|
| KS4 | Klasse | `selections` | `acquisitions` |
| KS5 | Unterklasse | `subclass.selections` | `subclass.acquisitions` |

Ausschnitt eines synthetischen Stufeneintrags mit zwei Fertigkeitswahlen

```json
{
  "selections": {
    "skillProficiency": "core:skill:survival"
  },
  "subclass": {
    "selections": {
      "skillProficiency": "core:skill:perception"
    }
  }
}
```

Der lokale Schlüssel bleibt in beiden Definitionen `skillProficiency`. Die Antwort der Unterklasse gehört zu der Charakterstufe, auf der sie die Wahl gewährt. Für innere Wahlen eines Erwerbs gilt weiterhin Q161.

## Q199 · Unterklassenwahl als reguläre Antwort

Die Klasse stellt die Wahl mit dem lokalen Schlüssel `subclass`. Der Stufeneintrag, auf dem die Figur die Wahl trifft, enthält unter `selections.subclass` die ID der gewählten Unterklassendefinition. Die Wahl folgt KS4 und erhält gemäß Q161 keine eigene UUID.

Ausschnitt der Wahlstufe für den Waldläufer

```json
{
  "classId": "core:class:ranger:2024",
  "selections": {
    "subclass": "core:subclass:hunter:2024"
  }
}
```

Die Mechanics ermitteln die gewählte Unterklasse für die jeweilige `classId` aus der geordneten Stufenhistorie. Die Wahl gilt ab ihrer Stufe. Weitere Stufen derselben Klasse wiederholen die ID nicht. Antworten und gespeicherte feste Erwerbe aus der Unterklasse gehören gemäß KS5 unter `subclass.selections` und `subclass.acquisitions` der jeweils gewährenden Stufe.

## Q161 · Auswahl ohne eigene UUID

Innerhalb einer Figur bestimmen die konkrete Quelle und der stabile lokale `choiceKey` die Zuordnung einer Antwort. Die `Selection` erhält keine eigene UUID. Unter `selections` dient der Wahlschlüssel bereits als Eigenschaftsname. Der Wert wiederholt weder die Quelle noch den Schlüssel.

| ID | Bezug | Beispiel |
|---|---|---|
| HI1 | Wahl bei einer konkreten Quelle | Erschaffungsregeln der Figur und `originFeat` gemäß EC3 |
| HI2 | Gespeicherter Erwerb | Die `id` unter `origin.selections.originFeat` gehört zum erworbenen Talent. Für die innere Wahl bilden diese UUID und `spellcastingAbility` die Zuordnung. |
| HI3 | Einzelnes Änderungsereignis | Mehrere Änderungen derselben Wahl sind getrennte Ereignisse. Das Ereignisformat bleibt offen. |

Wird bei derselben Herkunftswahl ein anderes Talent gewählt, bleibt die äußere Wahl unter demselben Schlüssel auffindbar. Der neue Erwerb erhält eine eigene UUID gemäß Q154. Eine geänderte Antwort innerhalb eines fortbestehenden Erwerbs lässt dessen UUID unverändert.

## Q162 · Eigene UUID pro Charakterstufe

Jeder Eintrag der Stufenhistorie hat ab der ersten Charakterstufe eine eigene UUID im Feld `id`. Die Anwendungsschicht stellt sie beim Anlegen bereit. PS-D2 speichert sie am Stufeneintrag und API7 überträgt sie unverändert. `classId` verweist auf die Klassendefinition. Die Reihenfolge bestimmt weiterhin Charakterstufe und Klassenstufe gemäß Q17.

Bei einer Korrektur des TP-Wurfs oder einer Umsortierung bleibt die UUID beim selben Eintrag. Ein neu angelegter Stufeneintrag erhält eine neue UUID. Für eine Wahl an der Stufe bilden die UUID des Stufeneintrags, die Quelle (KS4 oder KS5) und der lokale `choiceKey` die Zuordnung gemäß Q161 und Q198. Ein gewählter Erwerb behält seine eigene Identität gemäß Q154.

Für [Q196](../mechanics/spellcasting.md) bezeichnet `progression[].level` in der Klassendefinition die Klassenstufe der Gewährung. Im Charakterdokument bestimmt die Reihenfolge der Einträge mit derselben `classId`, welcher Stufeneintrag diese Klassenstufe erreicht. Die Gewährungen aus der Klassendefinition bleiben gemäß Q157 ableitbar.

## Q164 · Direkte Zuordnung von Attributserhöhungen

Bei SA2 steht die gewählte Verteilung direkt unter dem Wahlschlüssel in `selections`. Jedes erhöhte Attribut ist ein Schlüssel mit der zugewiesenen Punktzahl als Wert. Die Antwort enthält nur die gewählten Erhöhungen. Die zugehörige Wahl legt fest, welche Attribute und Verteilungen zulässig sind. `character-mechanics` prüft die Antwort im Kontext ihrer Quelle.

Bei Mira enthält `origin.background.selections.abilityScoreIncrease` den Wert `{"dexterity": 2, "wisdom": 1}`. Die Attributsverbesserung auf Stufe 4 enthält separat die Antwort `{"dexterity": 1, "wisdom": 1}`. Die Beiträge bleiben bis zur Auswertung unterscheidbar.

## Q224 · Zauberfavoriten im Charakterdokument

Die Figur hält ihre Markierungen zentral in `favoriteSpells` in PS-D2. Jeder Eintrag verbindet `spellId` mit der konkreten Quelle `source` gemäß Q223. Für ZQ8 verweist die Quelle auf die UUID des Schilds aus `app.items`. Die Favoriten verwenden die gemeinsame Revision der Charakterzeile gemäß Q211.

API9 liefert die Zuordnungen zusammen mit den Zauberdaten. Der aktuelle Standort und die Verfügbarkeit werden unabhängig ermittelt. Die Markierung bleibt bei der Figur, auch wenn ein Gegenstand später den Besitzer wechselt. Sie verändert weder das Exemplar noch die Definition. Für eine rein abgeleitete Gewährung entsteht allein durch die Markierung kein eigener Erwerb gemäß Q157.

## Q225 · Typisierte Quellenreferenz mit Gewährungsschlüssel

**Gewährungsschlüssel (`grantKey`)**

Die Referenz eines Zauberfavoriten enthält neben `spellId` eine typisierte `source`. Deren `type` bestimmt die Art der Quellen-ID. `source.grantKey` verweist auf den stabilen lokalen `key` der Zaubergewährung in `camelCase` gemäß Q153.3 und Q197. Die Markierung benötigt keine eigene UUID für die Gewährung.

| ID | Direkte Quelle | Identität innerhalb der Figur |
|---|---|---|
| [ZQ1](../spells/README.md) | Klasse | `classId` |
| [ZQ2](../spells/README.md) | Unterklasse | `subclassId` |
| [ZQ3](../spells/README.md) | Spezies | `speciesId` |
| [ZQ4](../spells/README.md) | Erworbenes Talent | `acquisitionId` gemäß Q154 |
| [ZQ5](../spells/README.md) | Gegenstand | `itemId` gemäß Q94 |
| [ZQ6](../spells/README.md) | Gespeicherter Merkmalserwerb | `acquisitionId` gemäß Q154 |

Ein eigener synthetischer Prüffall ergänzt B2. Dasselbe Schild gewährt Moonbeam einmal über Weisheit (`moonbeamWisdom`) und einmal mit festem SG 17 (`moonbeamFixed`). Nur die zweite Gewährung ist favorisiert.

```json
{
  "favoriteSpells": [
    {
      "spellId": "core:spell:moonbeam:2024",
      "source": {
        "type": "item",
        "itemId": "16f4cb2c-c814-45a6-8886-37c3a92fbdaa",
        "grantKey": "moonbeamFixed"
      }
    }
  ]
}
```

Zwei Gewährungen derselben Quelle für denselben Zauber haben verschiedene Schlüssel. Alternative Kostenoptionen innerhalb einer Gewährung gemäß Q44 teilen die Markierung. Bei verschachtelten Merkmalen können mehrere unabhängige Pfade zur selben lokalen Gewährung führen (Q141.9).

## Q226 · Verschachtelte Zaubergewährungen (technischer Entwurf zu Q225)

Bei einer direkten Gewährung bleibt die Referenz aus Q225 unverändert. Bei verschachtelten Gewährungen enthält `source.featurePath` zusätzlich die geordnete Liste der lokalen Schlüssel der dazwischenliegenden Merkmalsgewährungen. Die Auflösung beginnt bei der konkreten Quelle und folgt je Schritt genau einem `FeatureGrant.key`. Am Ziel identifiziert `grantKey` die Zaubergewährung. Die zugehörige `spellId` muss übereinstimmen.

Jeder Schritt folgt [Q197-G](../compendium/entries.md). Fehlt ein Schritt oder passt die Zielgewährung nicht zur gespeicherten `spellId`, darf keine andere gleichnamige Quelle einspringen. Ein ungültiger Verweis ist ein Integritätsfehler. Eine lediglich inaktive Quelle behält ihren Favoriten. Bei einem späteren Paketwechsel verhindert ein ungültig werdender Verweis die Aktivierung, bis er geklärt ist.

Beispiel gemäß Q141.9 mit zwei Wegen vom selben Schild zum selben Merkmal. Beide Wege enden bei `grantKey: "moonbeam"`. Die Pfade `["moonBlessing", "moonMagic"]` und `["nightWard", "moonMagic"]` unterscheiden die Markierungen. Eine direkte Gewährung am Schild verwendet keinen `featurePath`. Weder Positionen in Listen noch übersetzte Namen kommen im Pfad vor.

Für einen bereits gespeicherten Erwerb beginnt die Referenz bei dessen `acquisitionId`. Der Pfad wiederholt die Herkunft dieses Erwerbs nicht. Die Auflösung muss je Schritt im Kontext der Quelle eindeutig sein. Mehrdeutige Pfade dürfen nicht anhand der Reihenfolge aufgelöst werden.
