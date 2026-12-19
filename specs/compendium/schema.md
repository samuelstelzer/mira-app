# Eintragsschemas und Referenzprüfung

[LA-K](README.md) · [Eintragstypen](entries.md) · [Prüffälle](testing.md)

Drei Prüfungen greifen ineinander. Das Schema prüft die Form des Eintrags und liefert seine Verweise. Builder oder Backend prüfen die Ziele im jeweils erlaubten Bestand. Der Adapter übergibt die fachlichen Eingaben an die [Mechanics](../rules/mechanics.md). Für die Speicherung der Beziehungen gilt [GT5](../persistence/README.md).

## Q134.3 · CP11 – Zwei Workspace-Pakete im Kompendium

`compendium/schema/` (`@mira/compendium-schema`) enthält die Eintragsschemas, abgeleitete Eintragstypen, synchrone Strukturprüfung und Referenzextraktion aus Q134.1–Q134.2. `compendium/builder/` (`@mira/compendium-builder`) liest die Quelldateien, ermittelt Metadaten und IDs aus Pfaden und erzeugt die Regelpakete. Für beide Pakete gelten REPO6–REPO10.

| ID | Importregel |
|---|---|
| Q134.3-DG1 | Der Builder darf die öffentliche Schnittstelle des Schemapakets verwenden. |
| Q134.3-DG2 | Backend-Adapter für Import, Persistierung und Homebrew dürfen dieselbe Schnittstelle verwenden. |
| Q134.3-DG3 | Das Schemapaket bleibt unabhängig vom Builder. |
| Q134.3-DG4 | Das Schemapaket bleibt unabhängig vom Backend. |
| Q134.3-DG5 | Das Schemapaket importiert keine Mechanics. |
| Q134.3-DG6 | Die Mechanics importieren das Schemapaket nicht. |
| Q134.3-DG7 | Die Mechanics bleiben unabhängig von TypeBox. |
| Q134.3-DG8 | Das Backend liest die erzeugten Paketdaten und importiert keinen Builder-Code. |
| Q134.3-DG9 | Das Frontend erhält vorerst keinen Zugriff auf das Schemapaket. |
| Q134.3-DG10 | Auch synchrone und asynchrone Vue-Komponenten bleiben vom Schemapaket unabhängig. |

## Q126 · CP03 – Typsystem des Kompendiums

**Eintragstyp (`EntryType`)**

Der Eintragstyp klassifiziert einen Kompendiumseintrag und bestimmt dessen Schema, etwa `class` für einen `ClassEntry`.

- **Q126-ET1** Jeder Eintrag besitzt genau einen `type`.
- **Q126-ET2** Für jeden Eintragstyp gibt es ein eigenes Schema.
- **Q126-ET3** Gemeinsame Eigenschaften werden zentral definiert.
- **Q126-ET4** TypeScript modelliert `Entry` als Discriminated Union. Jeder einzelne Typ legt den Wert von `type` als Literal fest.
- **Q126-ET5** `type EntryType = Entry['type']` leitet die zulässigen Typwerte aus `Entry` ab. So entfällt eine zweite, manuell gepflegte Typenliste.
- **Q126-ET6** Neue Eintragstypen können unabhängig von ihrer Unterstützung durch die Mechanics hinzukommen.

Q126-ET5 gilt für die statische Typprüfung. Q134.2 legt die gemeinsame Grundlage für Eintragstypen und Laufzeitprüfung fest.

## Q134.1 · Deklarative Referenzen im Eintragsschema

Das Eintragsschema kennzeichnet Verweisfelder mit erwartetem Zieltyp und fachlicher Beziehung. Aus der Schemadefinition werden TypeScript-Eintragstypen, Laufzeitprüfung und die Angaben für die Referenzextraktion abgeleitet. Die Fachtypen der Mechanics bleiben eigenständig.

Eine synchrone Funktion ermittelt die Referenzen aus strukturell geprüften Einträgen. Der Kompendium-Import und die Homebrew-Speicherung verwenden hierfür dieselben Deklarationen. Die Anwendung löst erforderliche Ziele im zulässigen Datenbestand auf und prüft ihren Typ. Der Datenbankadapter schreibt die abgeleiteten Beziehungen gemäß GT5. Für Herkunftsreferenzen gelten die getrennten Prüfzeitpunkte gemäß Q205 und die JSONB-Ablage gemäß Q206.

## Q134.2 · CP11 – TypeBox für Eintragsschemas

- **TB1** Das Kompendium definiert die Eintragsschemas mit TypeBox.
- **TB2** Die TypeScript-Typen der Einträge werden aus den Schemas abgeleitet.
- **TB3** Dieselben Schemas dienen der strukturellen Laufzeitprüfung.
- **TB4** Die typisierte Annotation `x-mira-reference` beschreibt erwarteten Zieltyp und Beziehung am Verweisfeld.
- **TB5** Eine reine synchrone Funktion extrahiert die Referenzen gemäß Q134.1.
- **TB6** Die Mechanics-Pakete behalten ihre eigenen Fachtypen und bleiben unabhängig von TypeBox.
- **TB7** Die Eintragsschemas bleiben frei von Datenbank-, Netzwerk- und Frameworkabhängigkeiten.
- **TB8** Die Extraktion unterstützt die tatsächlich benötigten Schemakonstrukte. Nicht unterstützte Konstrukte mit möglichen Referenzen müssen als Fehler auffallen.

## Q134.4 · CP11 – Gemeinsame fachliche Daten und getrennte Metadaten

Vollständige Kompendiums- und Homebrew-Einträge bündeln ihre fachlichen Eigenschaften unter `data`. Der Typ des Eintrags bestimmt das Schema für `data`. Identität, Typ, Edition und weitere Metadaten stehen außerhalb. Die Aufteilung am Beispiel eines Gegenstands gilt entsprechend für weitere unterstützte Typen.

| ID | Schema | Zuständigkeit |
|---|---|---|
| Q134.4-SK1 | `ItemDataSchema` | `compendium/schema` definiert die gemeinsamen Eigenschaften einschließlich fachlicher Verweise. |
| Q134.4-SK2 | `EntryMetadataSchema` | `compendium/schema` beschreibt die Metadaten von Kompendiumseinträgen. |
| Q134.4-SK3 | `ItemEntrySchema` | `compendium/schema` kombiniert Kompendiumsmetadaten, den Typ `item` und `ItemDataSchema` unter `data`. |
| Q134.4-SK4 | `HomebrewMetadataSchema` | Das Backend definiert die Metadaten eigener Einträge einschließlich UUID und optionaler Herkunftsreferenz. |
| Q134.4-SK5 | `HomebrewItemSchema` | Der Backend-Adapter kombiniert Homebrew-Metadaten, den Typ `item` und dasselbe `ItemDataSchema` unter `data`. |

Der Adapter speichert den Inhalt von `data` direkt in der JSONB-Spalte `data` gemäß GT2. Ein Verweis auf Moonbeam liegt beispielsweise im vollständigen Eintrag unter `data.spells[0].spellId`. Der Extraktor kann bei beiden Herkunftsarten dieselbe Deklaration im fachlichen Schema verwenden. Die Vorlage des Schilds aus Q95 bleibt eine getrennte Herkunftsangabe. Das Autorenformat, die API-Darstellung und die Eingaben der Mechanics bleiben eigenständige Verträge.

## Q123 · CP03 – Identität von Bestandteilen

| ID | Ebene | Identität und Beispiel |
|---|---|---|
| Q123-IM1 | Eigenständige Definition | Eine stabile ID gemäß Q115 und Q125, etwa für das Merkmal „Segen des Mondlichts“ oder einen eigenständig verwendbaren Zauber. |
| Q123-IM2 | Lokal identifizierbarer Bestandteil | Ein stabiler Schlüssel innerhalb der Definition, etwa für eine einzeln adressierbare Kostenoption. Gemeinsam mit der Definitions-ID bleibt der Bestandteil nach Umsortierung oder Übersetzung erreichbar. |
| Q123-IM3 | Eingebetteter Wert | Keine eigene Identität, etwa für die Reichweite der Dunkelsicht aus MF1. |

[Ressourcendefinitionen gemäß Q141.7](../character-sheet/features-and-resources.md) folgen Q123-IM2. Der lokale Schlüssel bleibt bei Umsortierung und Übersetzung stabil. Verschiedene Quellen dürfen denselben Schlüssel verwenden. Eine Ressourcendefinition erhält in F01 keine eigene Eintrags-ID.

Bei [Ressourcenbindungen gemäß Q141.8](../character-sheet/features-and-resources.md) benennt RS4 einen lokalen Eingang. Nach Auflösung des gewährten Merkmals lässt sich im jeweiligen Bestand gemäß GV4 prüfen, ob alle benötigten Eingänge gebunden sind und die verwendeten Schlüssel existieren. Nur die in einer Bindung enthaltenen Eintragsverweise, etwa `classId` aus RS2, fließen in die Referenzextraktion ein. Welches konkrete Schild die Ladungen bereitstellt, ergibt sich erst aus Miras Inventar und der jeweiligen Gewährung.

Fachliche Eigenständigkeit entscheidet über eine eigene Definition. Eine Detailansicht allein erfordert keine eigene Definition. Für Fähigkeiten gilt Q130.

## Q141.11 · Komposition der Kompendiumsdefinitionen

Merkmale und Talente besitzen jeweils einen eigenen Eintragstyp und ein eigenes Schema gemäß Q126. Jeder Typ führt die fachlichen Bestandteile, die er unterstützt, direkt in `data` auf. Die Teilschemas für gemeinsame Bestandteile wie Übersetzungen (CP-A), Effektgruppen (CP-B) und Auswahlmöglichkeiten (CP-C) werden in `compendium/schema/` zentral definiert. Der jeweilige Eintragstyp bestimmt, welche dieser Felder zulässig oder erforderlich sind.

Die Talentdefinition erbt keine Felder der Merkmalsdefinition. Ein gemeinsamer `benefits`-Container entfällt. Ein Talent kann eigene Effekte enthalten und bei fachlichem Bedarf ein eigenständiges Merkmal gewähren. Für die eigenen Effekte ist kein zusätzlicher Merkmalseintrag erforderlich. Die Mechanics werten gleichartige Beiträge über ihre eigenen Fachtypen gemäß Q138 aus und erhalten die konkrete Herkunft.

## Q136 · Typisierte Parameter beim Gewähren eines Merkmals

**Gewährung eines Merkmals (`FeatureGrant`)**

Ein `FeatureGrant` hat gemäß Q197 einen stabilen lokalen `key`, verweist mit `featureId` auf das gewährte Merkmal und liefert die für diese Gewährung vorgesehenen Parameter.

| ID | Zuständigkeit | Inhalt |
|---|---|---|
| AG1 | `FeatureEntry` | Identität, Beschreibung, gegebenenfalls Aktivierung und unterstützte Mechanik |
| AG2 | `FeatureGrant` | Lokaler `key`, Verweis `featureId` und gegebenenfalls typisierte Werte in `parameters`. Bei Merkmalen ohne variable Angaben genügen Schlüssel und Verweis. |
| AG3 | Gewährende Quelle | Ein Merkmal, ein Gegenstand oder eine andere Quelle enthält die Gewährung und bleibt als Herkunft nachvollziehbar. |
| AG4 | Mechanics | Gemeinsame Wirkungen wie Dunkelsicht wertet `creature-mechanics` aus. Charakterspezifische Regeln verbleiben gemäß Q79 in `character-mechanics`. |

Die Reichweite eines Spezialsinns folgt der gleichen Trennung zwischen Definition und Gewährung. Für D1–D3 gilt der eigene Verweis gemäß Q141.3.

## Q137 · Zweistufige Prüfung der Gewährung eines Merkmals

- **GV1** Zunächst die Struktur prüfen. Ein `FeatureGrant` enthält `key`, `featureId` und optional ein Objekt `parameters`. Die Prüfung der einzelnen Parameter steht zu diesem Zeitpunkt noch aus.
- **GV2** Dann die referenzierte Fähigkeit im zulässigen Bestand gemäß RF1–RF6 auflösen. Das Feld `mechanic` der aufgelösten Fähigkeit bestimmt für unterstützte Mechaniken das Parameterschema. Die Gewährung wiederholt den Mechanikschlüssel nicht.
- **GV3** Die Parameter einschließlich Pflichtfeldern und zulässigen Werten anhand dieses Schemas prüfen. Nur die geprüften Parameter werden in typisierte fachliche Eingaben für die Mechanics übersetzt.
- **GV4** Beim Paketbau und Import gilt der jeweilige Paketbestand. Beim späteren Speichern von Homebrew und beim Paketwechsel zählt der Zielkontext. Die strukturbezogene Prüfung bleibt synchron und unabhängig vom Laden der Ziele.

Ein formal gültiges Parameterobjekt kann nach Auflösung der Fähigkeit an einem falschen Werttyp scheitern. Redaktionelle Einträge ohne ausführbare Mechanik bleiben gemäß CG7 möglich.

## Q138 · Parameterschemas und Fachtypen

`compendium/schema/` definiert die Parameterschemas in TypeBox und leitet daraus die Typen der geprüften Daten ab. Gemäß REPO5 definieren `creature-mechanics` und `character-mechanics` jeweils die schmalen Eingabetypen ihrer eigenen Regeln. Q134.3-DG5 bis Q134.3-DG7 gelten auch für reine Typimporte. Ein zusätzliches Vertragspaket entfällt.

Nach der Prüfung der Gewährung übersetzt der zuständige Adapter die geprüften Parameter und die gewährende Quelle in den fachlichen Eingabetyp. Beispielsweise erhält `creature-mechanics` für den Spezialsinn aus MF1 gemäß Q141.3 einen Beitrag mit `rangeFeet` und `source`. Weder ungeprüfte Werte vom Typ `unknown` noch der gesamte Kompendiumseintrag sind Eingaben dieser Berechnung. Im Frontend bleibt API5 maßgeblich. Der TypeScript-Check prüft die Typzuordnung, CT06 die fachliche Zuordnung von Wert und Quelle.
