# Traglast, Einstimmung und Währungen

[Grundregeln](README.md) · [Inventaransicht](../character-sheet/inventory.md) · [Prüffälle](testing.md)

Die Mechaniken verwenden den tatsächlichen Besitz mit den [direkten Ortsverweisen](../persistence/inventory-and-notes.md). Die Aktivierung einzelner Wirkungen regeln die [Effektgruppen](effects.md).

## Q186 · GR07 – Direkte Faktoren je Größenkategorie

Die Quelldatei `core/rule/carrying-capacity.json` enthält den Faktor in Pfund pro Attributspunkt für jede der sechs Größenkategorien aus Q147.

```json
{
  "mechanic": "carryingCapacity",
  "ability": "strength",
  "factors": {
    "tiny": 7.5,
    "small": 15,
    "medium": 15,
    "large": 30,
    "huge": 60,
    "gargantuan": 120
  }
}
```

Der Standardregelsatz verweist über `data.rules.carryingCapacity` auf `core:rule:carrying-capacity`. Der Regelkontext kann GR07 gemäß Q209 ersetzen. Die Mechanics multiplizieren den wirksamen Attributwert mit dem Faktor der wirksamen Größenkategorie. Für Mira ergibt das 12 × 15 = 180 Pfund. Das mitgeführte Gewicht wird unabhängig davon gemäß TL2 und TL3 ermittelt.

## Q187 · GR08 – Feste Grundkapazität für Einstimmung

Die Quelldatei `core/rule/attunement.json` legt fest, wie viele Einstimmungsplätze der Regelsatz jeder Figur gewährt.

```json
{
  "mechanic": "attunement",
  "capacity": 3
}
```

Der Standardregelsatz verweist über `data.rules.attunement` auf `core:rule:attunement`. Der Regelkontext kann GR08 gemäß Q209 ersetzen. Die Mechanics addieren zur festen Grundkapazität die wirksamen individuellen Boni gemäß EP2. Bei einem stufenabhängigen Klassenmerkmal bestimmt die Klassenprogression, wann der Bonus gilt. Die Belegung ergibt sich unabhängig davon aus den eingestimmten Exemplaren gemäß EP3 und EP4.

| ID | Grundkapazität | Bonus aus Klassenmerkmal | Verfügbare Plätze insgesamt |
|---|---:|---:|---:|
| AT1 | 3 | +0 | 3 |
| AT2 | 3 | +1 | 4 |
| AT3 | 5 (Homebrew) | +0 | 5 |
| AT4 | 5 (Homebrew) | +1 | 6 |

## Q189 · GR10 – Münzarten als Gegenstände

**Münzart**

Eine Münzart ist ein stapelbarer `ItemEntry` der Kategorie `coin`. Die Definition enthält den Namen und das Kürzel je Sprache. Jeder konkrete Münzstapel verweist gemäß GI4 auf diese Definition und hat eine eigene Menge und einen Aufbewahrungsort.

Beispiel für `core/item/gold-piece.json`

```json
{
  "category": "coin",
  "stackable": true,
  "translations": {
    "de": { "name": "Goldmünze", "abbreviation": "GM" },
    "en": { "name": "Gold Piece", "abbreviation": "GP" }
  }
}
```

Der aktive Regelsatz wählt über `data.rules.currency` die Währungsregel. Die Standardwerte aus WÄ1–WÄ5 stehen in `core/rule/currency.json`.

```json
{
  "mechanic": "currency",
  "coinsPerPound": 50,
  "displayItemId": "core:item:gold-piece",
  "denominations": [
    { "itemId": "core:item:copper-piece", "value": 1 },
    { "itemId": "core:item:silver-piece", "value": 10 },
    { "itemId": "core:item:electrum-piece", "value": 50 },
    { "itemId": "core:item:gold-piece", "value": 100 },
    { "itemId": "core:item:platinum-piece", "value": 1000 }
  ]
}
```

In `denominations` verweist `itemId` auf die Münzdefinition. Die Mechanics summieren für VM2 je Stapel die Menge mal `value` in ganzzahligen Einheiten der kleinsten Stückelung. Die Stapel bleiben gemäß VM7 unverändert.

Für VM6 teilen die Mechanics die Anzahl aller mitgeführten Münzen durch `coinsPerPound`. GR10 ist die einzige Quelle für das Münzgewicht. Die Münzdefinition enthält kein zusätzliches Einzelgewicht.

## Q190 · GR10 – Münzart für die Vermögensanzeige

`displayItemId` verweist auf die Münzdefinition für die Anzeige des Gesamtwerts. Die ID muss genau einmal in `denominations[].itemId` vorkommen. Für die Anzeige teilen die Mechanics die Summe aus Q189 durch den Wert dieser Münzart. Das Kürzel stammt aus der Übersetzung des referenzierten Eintrags.

Mit 2 GM, 3 SM und 5 KM ergibt sich die Summe 235. Die Standardregel zeigt 2,35 GM an. Wählt ein Regelsatz mit gleichen Münzwerten `core:item:silver-piece` als `displayItemId`, zeigt der Bogen 23,5 SM an. Mengen und Gewicht bleiben gleich.
