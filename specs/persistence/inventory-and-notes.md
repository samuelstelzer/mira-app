# Besitz, Lagerorte und persönliche Notizen

[Speichergrenzen und Metadaten](README.md) · [Inventar](../inventory/README.md) · [Notizen](../notes/README.md) · [Prüffälle](testing.md)

Die Figur, die Definition eines Gegenstands, das konkrete Exemplar und einzelne Notizen können sich unabhängig ändern. Die Darstellung verwendet den [gemeinsamen Lesevertrag](../character-sheet/api.md).

## Q93 · Getrennte Revisionen im Inventar

**Gegenstandsdefinition**

Eine Gegenstandsdefinition beschreibt die gemeinsamen Eigenschaften eines Gegenstandstyps, etwa Name, Effekte, Stapelbarkeit und erforderliche Einstimmung.

**Inventareintrag**

Ein Inventareintrag verweist auf eine Gegenstandsdefinition und hält den Zustand eines konkreten Exemplars oder eines Stapels gemäß ST1–ST4 fest.

Jeder Inventareintrag einschließlich Behältern und Stapeln sowie jede individuelle Gegenstandsdefinition führt eine eigene `revision`. Das Anlegen eines Schilds ändert den Stand seines Inventareintrags, eine Änderung seiner definierten Effekte den Stand der individuellen Definition. Die Neuberechnung abgeleiteter Werte erzeugt keine weitere Revision. F01 bleibt lesend.

## Q119 · RV03 – Definitionsverweis eines Inventareintrags

Ein Exemplar oder Stapel in `app.items` verweist auf genau eine vollständige Gegenstandsdefinition. Die Herkunft der Definition bestimmt die belegte Spalte. Beide Spalten sind einzeln nullable.

| ID | Spalte | PostgreSQL-Typ | Fremdschlüsselziel |
|---|---|---|---|
| GI7 | `compendium_entry_id` | `text` | `compendium.entry_identities` gemäß Q134.6-T2 |
| GI8 | `homebrew_entry_id` | `uuid` | `homebrew.entries` gemäß Q134.6-T5 |

Die Datenbank erzwingt die exklusive Belegung mit `CHECK ((compendium_entry_id IS NOT NULL) <> (homebrew_entry_id IS NOT NULL))`. Der jeweilige Fremdschlüssel sichert die Existenz des Ziels. Der Backend-Adapter prüft zusätzlich den Eintragstyp `item` und die Verfügbarkeit im Regelkontext der Figur. Für GI7 löst er die Identität über die gewählte Paketversion auf. Für GI8 muss die Definition zum selben Regelkontext gehören.

Der Adapter übergibt die belegte ID als `definitionId` an das fachliche Modell. API8 erhält die Herkunft gemäß IR4 aus der Zuordnung. Frontend und Mechanics benötigen keine Kenntnis der beiden Datenbankspalten. Die UUID des Inventareintrags bleibt von der ID seiner Definition unabhängig.

Ein Langschwert aus dem Kompendium belegt GI7. Der Schild des Mondes aus B2 belegt ausschließlich GI8 mit der UUID seiner fertigen Homebrew-Definition. Die ursprüngliche Schildvorlage bleibt gemäß Q206 in deren Herkunftsangaben.

Der optionale Eigenname gemäß [Q219](../inventory/README.md) wird am Inventareintrag als `app.items.custom_name` gespeichert und in API8 als `customName` übertragen. Die Spalte ist vom Typ `text` und darf `NULL` sein. Die Anzeigetexte werden bei der Darstellung gebildet. Eine eigene Homebrew-Definition ist dafür entbehrlich.

## Zuordnung von Inventareinträgen zu Lagerorten gemäß [Q220](../inventory/README.md#q220--benannte-externe-lagerorte)

Für [LO2–LO4](../inventory/README.md) sieht der Entwurf `app.storage_locations` mit UUID `id`, `character_id` als Verweis auf `app.characters` und `name` vor. LO1 bezeichnet das Mitführen durch die Figur und benötigt keinen Lagerdatensatz. API8 liefert die persönlichen Lagerorte mit ID und Name.

Ein Inventareintrag gehört zur Figur und speichert nur seine unmittelbare Zuordnung. Der technische Vorschlag für `app.items` verwendet zwei optionale Fremdschlüssel.

| ID | `container_id` → `app.items` | `storage_location_id` → `app.storage_locations` | Bedeutung |
|---|---|---|---|
| Q220-1 | leer | leer | Direkt bei der Figur |
| Q220-2 | leer | gesetzt | Direkt am benannten Lagerort |
| Q220-3 | gesetzt | leer | Im angegebenen Behälter |

Beide Verweise dürfen sich nur auf Einträge derselben Figur beziehen. Eine gleichzeitige Belegung ist ausgeschlossen. API8 überträgt die unmittelbare Zuordnung über `containerId` oder `storageLocationId`. Die Mechanics folgen für die Gewichtsberechnung der Behälterkette. Damit genügt bei der Truhe aus LO3 eine einzige Ortsangabe an der Truhe. Beutel und Münzen behalten ihre direkten Behälterverweise.

## Q95 · Eigene Gegenstandsdefinition aus einer Vorlage

**Herkunftsreferenz**

Die Herkunftsreferenz einer eigenen Gegenstandsdefinition dokumentiert die verwendete Vorlage einschließlich ihrer Editionsvariante gemäß Q19, sofern die Vorlage editionsabhängig ist.

- **HD1** Eine aus einer Vorlage erstellte `ItemDefinition` erhält eine eigene ID und übernimmt einmalig die vollständigen Eigenschaften der Vorlage. Individuelle Anpassungen sind Bestandteil dieser neuen Definition.
- **HD2** `sourceDefinitionId` identifiziert die Vorlage. HV5 ergänzt den genauen Stand bei der Übernahme. Die Berechnung benötigt die Vorlage weder zum Nachladen noch zum Zusammenführen der Eigenschaften.
- **HD3** Spätere Änderungen oder das Entfernen der Vorlage lassen die eigene Definition und deren Revision unverändert.
- **HD4** Jedes `Item` verweist gemäß GI4–GI5 auf die fertige Definition. Die Kopie entsteht einmal pro eigener Definition.

Der Schild des Mondes in B2 enthält den angepassten RK-Bonus von +2, den Bonus von +1 auf Intelligenz und den Verweis auf Moonbeam. Der ursprüngliche RK-Bonus von +1 wird bei der Berechnung nicht erneut addiert. F01 liest die fertige Definition. Ein späterer Vorlagenabgleich bleibt außerhalb von F01.

## R8-IV · Technischer Entwurf zu PS-D3

`app.items` erhält neben MD1–MD4 und GI7–GI8 die Zuordnung `character_id`, eine positive ganzzahlige `quantity`, `equipped`, `attuned`, `custom_name` und die beiden direkten Ortsverweise gemäß Q220. Der Adapter prüft Menge 1 bei individuellen Exemplaren, die Eigenschaft als Behälter bei referenzierten Eltern, eine zyklenfreie Kette und die Zugehörigkeit zur Figur. `carried`, Gesamtgewicht und aktive Boni bleiben abgeleitet. Die Wahl der Waffenmeisterschaft liegt bei der gewährenden Quelle gemäß WM3.

**F05 · Spätere Schreibprüfungen.** Bei Inventar-, Lager- oder Kampagnenverwaltung ungültige Mengen, fremde Behälter oder Lagerorte, Nichtbehälter als Eltern, doppelte Ortszuordnung und direkte oder indirekte Zyklen jeweils ohne Teiländerung ablehnen. F01 benötigt sichere Auflösung und konsistente Lesedaten. Es führt keine Verschiebeoperation ein.

## Q68 · B14 – Separate Notizdatensätze

Jede persönliche Notiz erhält in PostgreSQL einen eigenen Datensatz mit Verweis auf die zugehörige Figur. Der BFF liefert Notizen und Charakterdaten gemeinsam gemäß Q64. Die Trennung ermöglicht später die unabhängige Bearbeitung und Synchronisation einzelner Notizen.

**R8-NO · Technischer Entwurf zu PS-D5.** `app.notes` trägt `id`, `character_id` und die Metadaten DV1–DV4. Das JSONB-Dokument `data` enthält Titel, strukturierte Abschnitte mit eingebetteten Verweisen, Kategorie, Schlagwörter, optionale Sitzungsnummer, Anheftung, Status und gesondert verknüpfte Inhalte. Die Beziehungen und Organisationszugehörigkeiten in PS-D2 haben jeweils eine stabile UUID. Der gemeinsame Abruf liefert die Notizen und die Ziele im Kontext der Figur. Für F01 ermittelt die frameworkunabhängige Frontend-Anwendungsschicht die Rückverweise aus beiden Verweisarten anhand von Zieltyp und ID. Jede Notiz erscheint pro Ziel einmal. Bei fehlenden Zielen gilt VT4. Für LA11 genügen Absätze und typisierte interne Verweise. Die Dokumentversion und erweiterbare Abschnittsstruktur erlauben spätere Formatierungen ohne Änderung der Ziel-IDs.

## Q69 · B14 – Strukturierter Notizinhalt

Der Inhalt jeder Notiz wird als editorunabhängiges JSON mit strukturierten Textabschnitten und internen Verweisen gespeichert. Ein Verweis enthält Zieltyp, stabile Ziel-ID, Ersatztext und optional eine eigene Beschriftung. Die unterstützten Formate stehen in [Q70](../notes/README.md).

Für [Gegenstandsverweise gemäß Q218](../notes/README.md) enthält `targetId` bei `targetType: "item"` die UUID aus `app.items.id`. Die Auflösung verwendet die über API8 geladenen Inventareinträge. `definitionId` gemäß Q119 dient ausschließlich der Zuordnung zur Definition und bleibt bei der Ermittlung der Rückverweise außer Betracht.

- **NF1** Automatisch aktualisierte Anzeigenamen ermöglichen.
- **NF2** Individuelle Linkbeschriftungen unterstützen.
- **NF3** Formatierungen, Überschriften und Listen ermöglichen.
- **NF4** Rückverweise aus den strukturierten Verweisen ermitteln können.
- **NF5** Lesbare Ersatztexte für gelöschte Verweisziele erhalten.
- **NF6** Spätere Integration eines Rich-Text-Editors ermöglichen.
