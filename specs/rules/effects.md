# Effekte, Voraussetzungen und Quellen

[Mechanics](mechanics.md) · [Einträge und Gewährungen](../compendium/entries.md) · [Prüffälle](testing.md)

Bei einer Ersetzung zuerst die wirksame Gewährung bestimmen. Anschließend für jede Gruppe die Bedingungen prüfen. Der Effekt bestimmt, wie aktive Beiträge kombiniert werden. Die Erklärung erhält auch die inaktiven und situativen Beiträge.

## Q96 · Fachlich typisierte Effekte

**Effekt**

Ein Effekt beschreibt eine einzelne regeltechnische Wirkung einer Quelle durch einen fachlichen Typ und die für diesen Typ erforderlichen Daten.

Regeldefinitionen beschreiben ihre Wirkungen als Liste typisierter Effekte. In TypeScript unterscheidet das Feld `type` die Varianten einer Discriminated Union. Unterschiedliche Quellen können denselben Effekttyp verwenden. Die Berechnungsdetails behalten die konkrete Quelle gemäß Q81 bei.

| ID | Beispielquelle | Beispieltyp | Wirkung |
|---|---|---|---|
| EF1 | Schild des Mondes | `modifier` mit `armorClass` | +2 RK |
| EF2 | Schild des Mondes | `modifier` mit `abilityScore` | +1 Intelligenz |
| EF3 | Schild des Mondes | `grantSpell` | Gewährt Moonbeam über den Schild gemäß Q34 |
| EF4 | Stiefel der Mondwacht | `modifier` mit `movementSpeed` | +5 Fuß Gehbewegung |

Die Beispiele legen keinen vollständigen Katalog fest. Neue Kombinationen unterstützter Effekte lassen sich in den Definitionen ausdrücken. Neue Wirkungsweisen erfordern eine Erweiterung der zuständigen Mechaniken samt Tests.

## Modifikatoren als Variante von Effect gemäß [Q228](../compendium/entries.md#q228--typisierte-modifikatoren-in-effektgruppen)

Die in [MT1–MT7](../compendium/entries.md) beschriebenen Modifikatoren liegen in den Effektgruppen aus Q97. Der Adapter übersetzt die typisierten Daten nach Q138. Die zuständige Mechanik wertet nur die für ihr Ziel vorgesehenen Operationen aus und erhält die Herkunft gemäß Q81. Ein `Modifier` ist von dem berechneten Attributmodifikator gemäß Q50 und den Formelparametern `ArmorClassModifierParameters` gemäß Q192.2 zu unterscheiden.

## Strukturierte Schutzwirkungen und Würfelbedingungen gemäß [Q229](../character-sheet/features-and-resources.md#q229--schutzwirkungen-vorteil-und-nachteil)

Der technische Entwurf für [RI1–RI12](../character-sheet/features-and-resources.md) ergänzt die Effektvarianten gemäß Q96. `damageResistance`, `damageImmunity` und `damageVulnerability` verwenden `damageTypeId` als typisierten Verweis auf einen Eintrag vom Typ `damage-type`. Eine sonstige Immunität wie RI4 enthält eine genaue Beschreibung ihres Geltungsbereichs. Die Immunität gegen Giftschaden aus RI2 lässt keine weitere Immunität ableiten.

`advantage` und `disadvantage` benennen den betroffenen Wurf über ein typisiertes `target`. Voraussetzungen der Gruppe kommen aus Q97. Situative Einschränkungen werden als lokalisierte Beschreibungen mitgeführt. Die Mechanics liefern die Beiträge mit Herkunft und Aktivierungsstatus gemäß Q81. Die Mapper ordnen sie den Anzeigen zu. Die Effekte durchlaufen keine numerische Modifikatoroperation.

```json
[
  { "type": "damageResistance", "damageTypeId": "core:damage-type:fire" },
  { "type": "disadvantage", "target": { "type": "skillCheck", "skillId": "core:skill:stealth" } }
]
```

Die beiden Beispiele zeigen die Effekte einzeln. Für RI6 verlangt die zugehörige Effektgruppe zusätzlich `equipped`.

## Auswertung der Merkmalsgewährungen gemäß [Q227](../compendium/entries.md#q227--ersetzung-einer-merkmalsgewährung)

Die Mechanics bestimmen anhand der gespeicherten Wahl die wirksamen Gewährungen. Erst danach prüfen sie die Voraussetzungen der Effektgruppen. Die Herkunft der Ersetzung bleibt für Q81 erhalten.

| ID | Entscheidung | Verhalten in F01 |
|---|---|---|
| RB01 | Voraussetzung beim Erwerb | Den gespeicherten Erwerb gemäß Q04 zugrunde legen |
| RB02 | Voraussetzung der aktuellen Wirkung | Unterstützte Bedingungen wie `carried` und `attuned` aus dem Charakterzustand auswerten |
| RB03 | Situativer Bonus | Die Bedingung gemäß BR5 separat vom Grundwert anzeigen |
| RB04 | Auslöser einer Nutzung | Die Beschreibung gemäß AK9 anzeigen. Die Spielsituation wird erst später geprüft. |
| RB05 | Ersetzung | Die gewählte Alternative berücksichtigen und die ersetzte Gewährung aus dieser Quelle ausschließen |

## Q97 · Effektgruppen mit gemeinsamen Voraussetzungen

**Effektgruppe (`EffectGroup`)**

Eine Effektgruppe bündelt die Effekte einer Quelle, die unter denselben Voraussetzungen aktiv sind.

- **EG1** `Effect` beschreibt die Wirkung gemäß Q96.
- **EG2** `EffectGroup` enthält die gemeinsamen Voraussetzungen (`requires`) und die Wirkungen (`effects`). Alle aufgeführten Voraussetzungen müssen erfüllt sein. Jede Gruppe wird unabhängig geprüft.
- **EG3** `ItemDefinition` enthält die Eigenschaften des Gegenstands und seine Effektgruppen (`effectGroups`).
- **EG4** `Item` liefert den Zustand des konkreten Exemplars, einschließlich `equipped` und `attuned`.

Die Standardfälle AB1–AB5 aus Q23 bleiben für Gruppen gültig, die das Anlegen und gegebenenfalls die Einstimmung verlangen. Andere Gruppen können allein die Einstimmung voraussetzen. Die Platzbelegung gemäß Q24 zählt das eingestimmte Exemplar einmal, unabhängig von der Anzahl aktiver Gruppen.

Im fiktiven Prüffall B2 setzt EF1 das Anlegen voraus, EF2 das Anlegen und die Einstimmung. Für EF3 gelten die Voraussetzungen aus Q221. F01 unterstützt nur die für die vereinbarten Beispiele benötigten Bedingungen.

## Q221 · Mitführen als Voraussetzung einer Effektgruppe

Eine Effektgruppe kann in `requires` ausdrücklich `carried` verlangen. Die Mechanics leiten den Wert aus der Zuordnung gemäß Q220 ab. Bei einem direkt mitgeführten Gegenstand oder im Inhalt eines mitgeführten Behälters gilt `carried = true`. Bei einem externen Lagerort gilt für den gesamten Inhalt `carried = false`. Eine zusätzliche Speicherung am Inventareintrag entfällt. Gemäß ET2 bleiben Gruppen ohne diese Voraussetzung vom Lagerort unabhängig, soweit ihre eigenen Bedingungen erfüllt sind.

Für EF3 am Schild des Mondes gilt `"requires": ["carried", "attuned"]`. Im mitgeführten Rucksack gewährt der eingestimmte Schild Moonbeam (IS3). Im Familienanwesen fehlt die Voraussetzung `carried` (IS5). Die Einstimmung bleibt in beiden Fällen bestehen und belegt genau einen Platz gemäß EP4. Moonbeam aus einer anderen Quelle behält seine eigene Verfügbarkeit gemäß Q34.

## Q98 · Einstimmungspflicht aus Effektgruppen

**Einstimmungspflicht**

Eine Gegenstandsdefinition hat einstimmungspflichtige Wirkungen, wenn mindestens eine ihrer Effektgruppen `attuned` voraussetzt.

- **ET1** Der Regelkern leitet `requiresAttunement` aus allen Gruppen der Definition ab, unabhängig davon, welche gerade aktiv sind. Ein zusätzliches gespeichertes Kennzeichen entfällt.
- **ET2** Für die Aktivierung jeder Gruppe gelten ausschließlich deren Voraussetzungen gemäß Q97. Der abgeleitete Wert sperrt keine anderen Gruppen.
- **ET3** Das gespeicherte `Item.attuned` beschreibt die tatsächliche Einstimmung gemäß AU4 und bestimmt die Platzbelegung gemäß Q24.
- **ET4** Ein typisierter Effekt `description` bildet rein beschreibende Wirkungen ab. Die Voraussetzungen seiner Gruppe zählen für ET1 und ET2. Der Text selbst wird nicht als Regel ausgeführt.

Ist der Schild des Mondes im Prüffall B2 angelegt und nicht eingestimmt, gilt `requiresAttunement = true`. EF1 gewährt +2 RK, EF2 und EF3 bleiben inaktiv. Der Schild belegt keinen Einstimmungsplatz.

## Q139 · Kombination mehrerer Beiträge

Die zuständige Mechanik kombiniert die Beiträge nach der fachlichen Regel für die jeweilige Wirkung. Für feste Reichweiten der Dunkelsicht ermittelt `creature-mechanics` das Maximum der aktiven Quellen gemäß D4–D6. Die Adapter erhalten die einzelnen Beiträge samt Herkunft für die Berechnung. Das Kompendium gibt keine allgemeine Aggregationsstrategie vor.

### Feste Reichweiten der Dunkelsicht

Das Berechnungsergebnis weist auch kleinere Reichweiten mit ihrer Herkunft aus. Eine ausdrückliche Erhöhung der Reichweite ist eine eigene Wirkung und fällt nicht unter diese Maximumsregel.

| ID | Aktive Quellen | Wirksame Reichweite |
|---|---|---|
| D4 | D1, D2 und D3 | 120 Fuß durch den Gegenstand |
| D5 | D1 und D3 nach Ablegen des Gegenstands | 90 Fuß durch das Klassenmerkmal |
| D6 | Nur D1 nach Wegfall des Klassenmerkmals | 60 Fuß durch die Spezies |

## Q140 · Verbesserungen bestehender Fähigkeiten

Eine Quelle gewährt eine Fähigkeit gemäß AG2. Verbessert sie eine bestehende Fähigkeit, enthält sie dafür einen eigenen, eingebetteten Modifikator gemäß Q130-AB4. Dieser Modifikator ist ein Effekt innerhalb einer Effektgruppe gemäß Q97 und Q228.

Im synthetischen Beispiel erhöht der Ring der Nacht (D7) eine vorhandene Dunkelsicht um 30 Fuß. `creature-mechanics` bestimmt zuerst die größte aktive feste Reichweite gemäß Q139 und wendet anschließend den aktiven Bonus an. Die Berechnungsdetails weisen Grundreichweite und Bonus jeweils mit ihrer Quelle aus.

| ID | Aktive Quellen | Ergebnis |
|---|---|---|
| D8 | D1 und D7 | 60 Fuß von der Spezies plus 30 Fuß vom Ring ergeben 90 Fuß. |
| D9 | D1, D2 und D7 | 120 Fuß vom Gegenstand plus 30 Fuß vom Ring ergeben 150 Fuß. |
| D10 | Nur D7 | Ohne gewährende Quelle hat die Figur keine Dunkelsicht. |
