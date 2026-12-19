# Quellen, Identitäten und Paketbau

[LA-K](README.md) · [Schema](schema.md) · [Prüffälle](testing.md)

Eine Sammlung liefert versionierte Einträge. Der Builder verbindet die lokalisierten Texte mit den strukturierten Daten, prüft die Einträge und erzeugt das Paket. Die Auswahl einer installierten Version liegt beim [Regelkontext](../persistence/rule-context.md).

## Q18 · Lokale Regeldefinitionen

**Lokale Regeldefinition**

Ein Eintrag des lokal importierten synthetischen Pakets beschreibt eine Regel über eine stabile ID, deutsche und englische Bezeichnungen und die benötigten Regeleigenschaften, getrennt von Charakterdaten und Berechnungslogik.

## Q19 · Edition je Regeldefinition

**Editionsvariante**

Jede Editionsvariante im Kompendium ist ein eigener Eintrag für 2014 oder 2024.

Eine Figur kann Varianten beider Editionen kombinieren. Editionsunabhängige Definitionen können gemeinsam verwendet werden. F01 benötigt nur die für die vereinbarten Beispiele erforderlichen Definitionen.

## Q115 · Identität von Regeldefinitionen

| ID | Feld | Bedeutung |
|---|---|---|
| ID1 | `id` | Stabile, eindeutige Identität der konkreten Definition. Fachliche Verweise wie `classDefinitionId` verwenden diesen Wert. |
| ID2 | Variantenzuordnung | Q125 hebt das gemeinsame Pflichtfeld auf. Eine spätere Gruppierung bleibt offen. |
| ID3 | `edition` | Zugehörige Regeledition, sofern relevant. Auch eine eigene Definition kann einer Edition zugeordnet sein. |
| ID4 | `contentHash` bzw. `revision` | Der Hash kennzeichnet den Inhalt eines Kompendiumseintrags gemäß Q134.7. Die Revision zählt Änderungen an einer Homebrew-Definition. Die Paketversion bleibt separat. |

Ein Verweis aus der Stufenhistorie wählt genau eine Definition. Eine umbenannte oder übersetzte Definition bleibt unter derselben ID erreichbar. Die Herkunft einer eigenen Kopie folgt Q95. Eigene Klassen sind ein Beispiel für die spätere Erweiterbarkeit und gehören nicht zu F01.

## Q125 · CP03 – Eintragsorientiertes Kompendium

**Kompendiumseintrag (`Entry`)**

Ein Kompendiumseintrag ist ein eigenständig adressierbarer Inhalt einer Sammlung (`Collection`), etwa der Waldläufer der Edition 2024.

Eine Sammlung enthält Einträge. `ClassEntry` bezeichnet einen Eintrag vom Typ `class`. Der Waldläufer 2014 und der Waldläufer 2024 sind zwei Einträge desselben Typs. `ClassDefinition` beschreibt die für die Charaktermechaniken benötigten Eigenschaften eines solchen Eintrags. Redaktionelle Einträge können ohne Unterstützung durch die Mechanics bestehen.

Die einzelnen Varianten haben kein gemeinsames Pflichtfeld `entryId` (Q124.1–Q124.2 durch Q125 abgelöst). Ob Varianten später über einen Index oder ein Feld gruppiert werden, bleibt offen. Q124 regelt das Format der konkreten ID.

## Q116 · Identität und Varianten nach Q124 und Q125

| ID | Regel |
|---|---|
| IK1 | Jede konkrete Regeldefinition hat eine eindeutige `id`. Für Kompendiumseinträge gilt Q124, für dynamische Homebrew-Definitionen IR5. |
| IK2 | Umbenennen und Übersetzen verändern die `id` nicht. |
| IK3 | Der lesbare Schlüssel gemäß Q117 enthält keine UUID. |
| IK4 | Jede Editionsvariante ist ein eigener Eintrag mit eigener ID. |
| IK5 | Auch innerhalb derselben Edition können mehrere Varianten existieren. |
| IK6 | Der Regelkern liest die Eigenschaften der referenzierten Definition. Er leitet keine Mechanik aus der Schreibweise einer ID ab. |
| IK7 | Doppelte Definitions-IDs führen beim Zusammenführen der Bestände zu einem Validierungsfehler. |
| IK8 | Automatisierte Prüfungen erfassen IDs, Definitionstypen und Verweise. |
| IK9 | Eigene Definitionen bleiben gemäß Q95 unabhängig von ihren Vorlagen. |

Die Einträge `core:class:ranger:2014` und `core:class:ranger:2024` teilen sich den Basisschlüssel `core:class:ranger`. Ein Verweis verwendet immer die vollständige ID. Die Herkunft einer Definition und ihre Regeledition sind getrennte Angaben. Eigene Klassen sind weiterhin außerhalb von F01.

## Q117 · Namensräume je Regelsammlung

Ein lesbarer Schlüssel folgt dem Schema `<namespace>:<type>:<slug>`. Das Schema beschreibt den gemeinsamen Teil möglicher Varianten. Q125 lässt die spätere Gruppierung offen.

| ID | Namensraum für Paketquellen | Beispiel |
|---|---|---|
| NR1 | `core` für allgemeine Einträge | `core:class:ranger` |
| NR2 | `custom` als spätere eigene Paketsammlung. [Dynamisches Homebrew](../homebrew/README.md) erhält UUIDs. | `custom:item:moon-shield` |

- **NR3** Das gepflegte Kompendium verwendet für die globalen ID-Segmente englische Schlüssel in `kebab-case`. Für lokale Schlüssel gilt Q153.3.
- **NR4** Beim späteren Anlegen eigener Einträge darf die Anwendung einen Schlüssel aus dem Namen vorschlagen.
- **NR5** Ein vergebener Schlüssel bleibt bei Umbenennungen und Übersetzungen erhalten.
- **NR6** Ist ein Schlüssel für einen neuen Eintrag desselben Typs in dieser Sammlung belegt, einen anderen freien Schlüssel wählen, etwa `moon-shield-2`.
- **NR7** Der lesbare Schlüssel enthält keine UUID. Bei dynamisch angelegtem Homebrew dient die UUID als konkrete ID gemäß IR5.
- **NR8** Die Schreibweise liefert keine Regeln. In `custom:class:my-custom-class-2024` gehört die Zahl zum Schlüssel. Die Edition wird separat angegeben.
- **NR9** Bei der Schlüsselvergabe und beim Zusammenführen von Sammlungen gleichlautende Schlüssel auf Konflikte prüfen. Zusammengehörige Varianten dürfen sich einen Schlüssel teilen. Die konkrete ID bleibt eindeutig.
- **NR10** Konflikte beim späteren Import erfordern eine explizite Zuordnung oder einen neuen Schlüssel. Ein gleicher Schlüssel allein rechtfertigt keine Zusammenführung fremder Einträge.

Eine dynamisch angelegte Homebrew-Variante des Waldläufers erhält eine eigene UUID. Eine eigenständige Klasse erhält einen neuen Eintrag, auch wenn sie dieselbe Vorlage verwendet. `sourceDefinitionId` dokumentiert ausschließlich die Vorlage. Eigene Klassen, zusätzliche Sammlungen, Importdialoge und die interaktive Schlüsselvergabe gehören nicht zum ersten Ausbau.

## Q124 · Lesbare Kompendium-IDs aus dem Quellpfad

Der Build erzeugt die `id` jedes Eintrags deterministisch aus dem fachlichen Pfad innerhalb der Quellen. Die Quelldatei wiederholt die ID nicht. Auch die synthetischen Daten aus Q66 durchlaufen diesen Build.

- **IR1** Veröffentlichte fachliche Schlüssel bleiben stabil. Eine Änderung mit Auswirkungen auf gespeicherte Referenzen erfordert eine explizite Migration.
- **IR2** Änderungen an Anzeigenamen und Übersetzungen lassen die ID unverändert.
- **IR3** Der Build prüft die Eindeutigkeit aller erzeugten IDs. IK7 gilt zusätzlich beim Zusammenführen der ausgewählten Bestände.
- **IR4** Nur der Build kennt den Aufbau der Kompendium-IDs. Backend, Frontend und Mechanics verwenden die vollständige ID als Schlüssel und lesen Typ, Edition und weitere Eigenschaften aus den Daten.
- **IR5** Dynamisch angelegte Homebrew-Definitionen behalten ihre UUID. Auch konkrete Inventareinträge behalten gemäß MD1 ihre eigene UUID.
- **IR6** Inhalts-Hash und Paketversion sind unabhängig von der stabilen Eintrags-ID veränderlich. Die Paketauswahl folgt Q118.

Beispielsweise verweist Miras Stufenhistorie auf `core:class:ranger:2024`. Ein editionsunabhängiger Eintrag kann die ID `core:damage-type:fire` tragen.

## Q127 · Reihenfolge im Quellpfad

Unter `compendium/sources/` folgen Sammlung, Typ, stabiler Schlüssel und gegebenenfalls Edition in dieser Reihenfolge. Die fachlichen Pfade `core/class/ranger/2024` und `core/damage-type/fire` ergeben die IDs aus Q124. Die Ebene `ranger` dient der Organisation der Editionen und erzeugt keinen weiteren Eintrag.

Das letzte Segment bildet den Dateinamen gemäß Q128. Die Schreibweise zusätzlicher Varianten bleibt offen.

## Q128 · CP04 – JSON mit optionalen Markdown-Begleitdateien

- **FD1** Jeder eigenständige Eintrag besitzt genau eine JSON-Quelldatei. Das Sammlungsmanifest `collection.json` aus Q134.9 ist kein Eintrag.
- **FD2** Bei editionsabhängigen Einträgen bezeichnet der Dateiname die Edition, etwa `core/spell/moonbeam/2024.json`.
- **FD3** Bei editionsunabhängigen Einträgen bezeichnet der Dateiname den stabilen Schlüssel, etwa `core/damage-type/fire.json`.
- **FD4** Dateiendungen gehören nicht zur ID. Die Beispiele ergeben `core:spell:moonbeam:2024` und `core:damage-type:fire`.
- **FD5** Lokalisierte Langtexte können im selben Verzeichnis als Markdown-Begleitdateien mit gemeinsamem Namensstamm liegen, etwa `2024.de.md`, `2024.en.md` oder `fire.de.md`.
- **FD6** Der Builder ordnet die Texte der jeweiligen Sprache zu und führt sie vor der Berechnung von `contentHash` in `data.translations` mit den strukturierten Angaben zusammen.
- **FD7** Kurze lokalisierte Eigenschaften wie Namen bleiben in der JSON-Quelldatei.

Die Begleitdateien haben keine eigene Eintrags-ID.

## Q128.1 · Ein optionales Markdown-Dokument je Eintrag und Sprache

Der Builder übernimmt das vollständige Markdown-Dokument als `data.translations.<sprache>.description`. Überschriften gliedern den Text frei. Sie erzeugen keine zusätzlichen Felder. Weder besondere Abschnittsmarkierungen noch sprachabhängige Überschriftentexte sind für die Verarbeitung erforderlich.

| ID | Inhalt | Ablage |
|---|---|---|
| TX1 | Name | JSON, in der jeweiligen Übersetzung |
| TX2 | Kurzbeschreibung | JSON, in der jeweiligen Übersetzung |
| TX3 | Vollständige Beschreibung | Ein zusammenhängendes optionales Markdown-Dokument |
| TX4 | Skalierungsmechanik | Strukturierte JSON-Daten |
| TX5 | Erläuterung der Skalierung | Abschnitt der Markdown-Beschreibung |
| TX6 | Mechanisch relevante Bedingungen | Strukturierte JSON-Daten |
| TX7 | Erläuterung der Bedingungen | Abschnitt der Markdown-Beschreibung |

Ein Umbenennen oder Verschieben der Überschrift „Auf höheren Graden“ ändert den redaktionellen Inhalt und damit den Inhalts-Hash gemäß Q134.8. Die Berechnung verwendet weiterhin ausschließlich die strukturierten Angaben.

## Q129 · Redaktioneller Umfang des Kompendiums

Das Kompendium unterstützt vollständige Regelbeschreibungen pro Eintrag. Der Umfang umfasst Q129-A1–Q129-A4 und Q129-B1–Q129-B5. Einzelne Einträge dürfen je nach Inhalt kürzer ausfallen.

| ID | Unterstützter Inhalt |
|---|---|
| Q129-A1 | Name und Kurzbeschreibung |
| Q129-A2 | Strukturierte mechanische Eigenschaften |
| Q129-A3 | Quellenangaben über Publikationsverweise gemäß Q202 |
| Q129-A4 | Deutsche und englische Fassungen |
| Q129-B1 | Mehrere Absätze |
| Q129-B2 | Listen, Tabellen und Hervorhebungen |
| Q129-B3 | Interne Verweise auf andere Kompendiumseinträge |
| Q129-B4 | Ausführliche Erläuterungen von Sonderregeln |
| Q129-B5 | Redaktionelle Inhalte ohne ausführbare Mechanik gemäß CG7 |

Ein redaktioneller Verweis allein gewährt keine Fähigkeit und löst keine Berechnung aus. Q128 regelt die Ablage der Texte. Eigenständige Wissensartikel, Hintergrundgeschichten, Medien und eine kapitelartige Navigation bleiben mögliche spätere Erweiterungen. Für LA-K gilt der synthetische Umfang aus Q135.

## Q202 · Publikationen als eigene Kompendiumseinträge

**Publikation (`PublicationEntry`)**

Ein Eintrag vom Typ `publication` beschreibt eine Publikation mit Erscheinungsjahr sowie Namen und Kürzeln je Sprache. Mehrere Einträge können auf dieselbe Publikation verweisen. Die konkrete Fundstelle gehört zum jeweiligen Quellenverweis.

| ID | Angabe | Bedeutung |
|---|---|---|
| HQ1 | `edition` am Regeleintrag | Zielregeledition gemäß ID3 |
| HQ2 | `sources[].publicationId` am Regeleintrag | Publikation, aus der der Inhalt stammt |
| HQ3 | `adaptation` am Regeleintrag | Beschreibung der redaktionellen Anpassung und optionaler Verweis auf die ursprüngliche Definition gemäß Q204 |

Beispiel für `core/publication/players-handbook-2014.json`

```json
{
  "year": 2014,
  "translations": {
    "en": { "name": "Player's Handbook", "abbreviation": "PHB" },
    "de": { "name": "Spielerhandbuch", "abbreviation": "SHB" }
  }
}
```

Der Builder erzeugt gemäß Q124–Q128 die ID `core:publication:players-handbook-2014`. Die Jahreszahl im Schlüssel unterscheidet Publikationen. Die Anwendung liest das Erscheinungsjahr aus `year`. Die Zielregeledition eines referenzierenden Eintrags bleibt davon unabhängig.

Auszug aus einem Regeleintrag mit einer Quellenangabe ohne Fundstelle

```json
{
  "sources": [
    { "publicationId": "core:publication:players-handbook-2014" }
  ]
}
```

Das Eintragsschema kennzeichnet `sources[].publicationId` gemäß TB4 als Verweis auf den Zieltyp `publication`. Für ME9 und ZD10 liefert der aufgelöste Publikationseintrag den lokalisierten Titel und das Kürzel. Die zugehörige Fundstelle und ein optionaler weiterführender Link beziehen sich auf den zitierten Inhalt. Die Angabe beeinflusst keine Berechnung. Die Vorlage einer Homebrew-Kopie bleibt gemäß Q95 in `sourceDefinitionId` dokumentiert.

## Q203 · Sprachabhängige Fundstellen im Quellenverweis

Ein Quellenverweis enthält einmalig die `publicationId`. Seine `translations` bündeln die Fundstelle je Sprache mit Seitenzahl (`page`), Abschnitt (`section`) und gegebenenfalls einem weiterführenden Link (`url`). Titel und Kürzel stammen aus der jeweiligen Übersetzung des `PublicationEntry` gemäß Q202. Die Quellenangabe ohne Fundstelle aus Q202 bleibt zulässig.

Synthetisches Beispiel mit unterschiedlichen Seitenzahlen für denselben Inhalt

```json
{
  "sources": [
    {
      "publicationId": "core:publication:example-handbook",
      "translations": {
        "de": { "page": 42, "section": "Klassen" },
        "en": { "page": 38, "section": "Classes" }
      }
    }
  ]
}
```

ME9 und ZD10 verwenden die Fundstelle der jeweiligen Sprachausgabe. Die Referenzextraktion nach TB4 erfasst für dieses Beispiel genau einen Verweis. Ein Sprachwechsel lässt die Publikations-ID unverändert.

## Q204 · HQ3 – Redaktionelle Anpassung

Ein redaktionell angepasster Regeleintrag trägt das Objekt `adaptation`. Die übersetzte Beschreibung erläutert die Änderung gegenüber der Vorlage. Das optionale Feld `adaptation.sourceId` verweist auf den ursprünglichen Regeleintrag. Fehlt für die Vorlage ein eigener Eintrag, kann die Redaktion die Anpassung allein mit ihrer Beschreibung dokumentieren. Die Publikation wird unabhängig davon über `sources[].publicationId` angegeben.

Auszug aus einer synthetischen Unterklassendefinition für die Zielregeledition 2024

```json
{
  "adaptation": {
    "sourceId": "core:subclass:example:2014",
    "translations": {
      "de": { "description": "Die Unterklasse gewährt das erste Merkmal auf Klassenstufe 3." },
      "en": { "description": "The subclass grants its first feature at class level 3." }
    }
  }
}
```

Die Zielvariante enthält ihre vollständige Progression gemäß Q201. Die Anzeige erhält die redaktionellen Angaben getrennt von den Eingaben der Mechanics. Der Regelkern liest weder die Beschreibung noch den ursprünglichen Eintrag für die Berechnung. Die Übernahme einer Homebrew-Vorlage gemäß Q95 bleibt ein eigener Vorgang.

## Q205 · Herkunftsreferenzen beim Build und im Regelkontext

Eine Herkunftsreferenz dokumentiert die Vorlage einer eigenständig auswertbaren Definition. Die Verfügbarkeit der Vorlage im aktiven Regelkontext ist für die Auswertung der Definition unerheblich.

| ID | Fall | Verhalten |
|---|---|---|
| HR1 | `sourceDefinitionId` einer Homebrew-Kopie | Die bestehende Herkunftsregel aus HD2 und HV5 gilt einschließlich der Angabe zur ursprünglichen Fassung. |
| HR2 | `adaptation.sourceId` einer redaktionellen Anpassung | Der optionale Verweis bezeichnet den ursprünglichen Regeleintrag gemäß Q204. |
| HR3 | Kompendium-Build | Ist HR2 angegeben, löst der Builder die vollständige ID im zulässigen Quellbestand auf. Ohne HR2 entfällt diese Prüfung. |
| HR4 | Ungültige Angabe beim Build | Eine unbekannte oder mehrdeutige ID oder ein falscher Zieltyp lässt den Build scheitern. Bei einer Unterklassenanpassung ist der erwartete Typ `subclass`. |
| HR5 | Anzeige im aktiven Regelkontext | Die Erläuterung der Anpassung bleibt sichtbar. Ein Link zum Original setzt ein im Kontext auflösbares Ziel voraus. |
| HR6 | Paketwechsel | Ein fehlendes Original allein blockiert den Wechsel nicht. Für die eigenen erforderlichen Verweise der Zieldefinition gilt weiterhin RF5. |

Die Unterscheidung erfolgt anhand der im Schema deklarierten Beziehung gemäß TB4. Dieselbe Ziel-ID kann gleichzeitig in einem erforderlichen Verweis vorkommen. Dieser Verweis wird unabhängig von HR2 geprüft.

## Q122 · CP12/CP13 – Dateibasierte Regelpakete

| ID | Entscheidung |
|---|---|
| KP9 | Die bearbeitbaren Quelldaten liegen als Dateien unter Git-Versionskontrolle. |
| KP10 | Der Build erzeugt aus denselben Eingaben reproduzierbare, versionierte JSON-Regelpakete. |
| KP11 | Veröffentlichte Paketversionen sind unveränderlich. Korrekturen erhalten eine neue Paketversion. |
| KP12 | Das Backend liest im Zielbetrieb die installierten Paketstände aus PostgreSQL gemäß Q132. |
| KP13 | Die fachliche Anwendung greift über einen Port auf die allgemeinen Definitionen zu. Der Adapter kapselt die Speicherung. |
| KP14 | LA-K führt gemäß Q135 die Kompendium-Tabellen und den Paketimport vor LA1 ein. |
| KP15 | Eigene Homebrew-Definitionen bleiben gemäß Q89 und Q93 in PostgreSQL. |
| KP16 | Die aus den Paketen erzeugte Datenbankprojektion ist die Zielarchitektur gemäß Q132. |
| KP17 | Das MVP benötigt weder eine separate Kompendium-API noch einen weiteren Dienst. |

Beim Lesen der Figur ermittelt das Backend die Paketstände über ihren Regelkontext gemäß Q118 und Q134.12. Es löst die benötigten allgemeinen Definitionen über den Port auf und ergänzt individuelle Definitionen aus PostgreSQL. Die Antwort enthält gemäß Q64–Q65 nur die für den Bogen benötigten Definitionen. Eine fehlende Paketversion darf der Adapter nicht durch die neueste ersetzen.

Q66 und Q135 beschreiben den Einstieg mit einem synthetischen Paket aus den Quellen gemäß Q128.

## Q134.7 · CP14 – Inhalts-Hash je Eintrag

Der Compendium-Build erzeugt `contentHash` deterministisch aus dem normalisierten Eintragsinhalt. Er benötigt weder die Datenbank noch die Historie vorheriger Builds. Paketversion, Build-Zeitpunkt und der Hash selbst gehen nicht in die Berechnung ein. Die Paketprüfsumme gilt separat für das gesamte Artefakt.

Kehrt ein Eintrag bei gleicher Schema-Version zum ursprünglichen Inhalt zurück, entsteht derselbe Inhalts-Hash. Ab CP14b ordnet der Import die bereits vorhandene Fassung erneut zu. Die zeitliche Abfolge ergibt sich aus den Paketständen. Homebrew, Charakterdokumente, Notizen und Inventareinträge behalten ihre fortlaufenden Revisionen.

## Q134.8 · CP14 – Gemeinsamer Inhalts-Hash

- **CH1** Die Hash-Eingabe umfasst die Schema-Version des Eintrags und das vollständige `data` einschließlich Übersetzungen.
- **CH2** Der Builder serialisiert beide Bestandteile gemeinsam und deterministisch.
- **CH3** Die Reihenfolge von Objektschlüsseln ist auf jeder Ebene unerheblich.
- **CH4** Die Reihenfolge der Arrayelemente bleibt relevant.
- **CH5** Referenzierte IDs sind Bestandteil der Eingabe. Änderungen an den Zielinhalten allein ändern den Hash der Quelle nicht.
- **CH6** Paketversion, Zeitstempel und generierte technische Metadaten wie der Hash selbst bleiben ausgeschlossen.
- **CH7** Der Builder berechnet `contentHash` mit SHA-256.
- **CH8** Die Kombination `(entry_id, content_hash)` identifiziert eine Fassung eindeutig.

Eine korrigierte Übersetzung erzeugt eine neue Fassung. Der Hash allein gibt keine Auskunft darüber, ob sich die Mechanik geändert hat. Q134.9 regelt die Freigabe neuer Paketversionen.

## Q134.9 · CP14 – Explizite Paketversion im Collection-Manifest

Je Sammlung enthält `compendium/sources/<namespace>/collection.json` die Felder `namespace`, `version` und `schemaVersion`. Die Paketversion wird bewusst im Manifest gesetzt. Der Builder prüft die Übereinstimmung des Namensraums mit dem Quellpfad und behandelt das Manifest getrennt von den Einträgen. In LA-K prüft der Import Q134.9-CI5 gegen installierte Artefakte. Die folgenden Freigabefälle gelten vollständig ab CP14c.

| ID | Fall | Verhalten |
|---|---|---|
| Q134.9-CI1 | Inhalt und Version unverändert | Bestehende Paketversion weiterverwenden, etwa bei reinen App-Änderungen. |
| Q134.9-CI2 | Inhalt geändert, Version erhöht | Neues Paket unter der angegebenen Version erzeugen. |
| Q134.9-CI3 | Inhalt geändert, Version unverändert | Entwurfsbuild zulassen. Die Freigabeprüfung vor dem Merge auf `main` scheitert. |
| Q134.9-CI4 | Nur die Version erhöht | Auf die fehlende Inhaltsänderung hinweisen. |
| Q134.9-CI5 | Bereits veröffentlichte Version mit abweichender Artefaktprüfsumme | Veröffentlichung und Import ablehnen. |

Die Prüfung vergleicht den freizugebenden Stand mit dem bisherigen Stand der Sammlung. Sie berücksichtigt hinzugefügte und entfernte IDs, deren Inhalts-Hashes und veröffentlichungsrelevante Metadaten wie die Schema-Version. Die neue Paketversionsnummer selbst zählt nicht als Inhaltsänderung. Q134.9-CI5 schützt die Unveränderlichkeit des vollständigen veröffentlichten Artefakts unabhängig von diesem Vergleich.

In CP14c läuft der Vergleich zuerst lokal und später auch in CI. Installation und Aktivierung bleiben gemäß Q134.10 getrennt.
