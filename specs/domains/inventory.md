# Inventory and wealth

## Ownership and location

**RULE-010** Use present possessions for wealth, load and effects. Starting equipment is a one-time allocation. Recalculation cannot restore sold items or spent money. An item definition controls stackability, reusable properties and [effects](mechanics.md). Each instance or stack has its own UUID, quantity, optional `customName` and local state. Give individuals quantity one. Twenty arrows, three potions and five rations form three stacks. Two longswords of one definition remain independently identifiable and equippable.

Show a custom name followed by the localized type in parentheses, e.g. Mondsplitter (Langschwert) or Mondsplitter (Longsword). Otherwise use the translated type alone. Names affect neither mechanics nor identity. [Note labels](notes.md) have their own precedence.

**RULE-011** A character can carry an entry directly or inside nested individual containers. External locations have stable IDs and names, such as a room, estate or wagon. A chest at the estate is itself an item. Follow the outermost container for carried status. Sum each container's own weight and every descendant exactly once. Exclude entire externally stored trees from carried weight. Special magical capacities, shared storage, access management and party funds are separate extensions.

## Carrying and currency

**RULE-012** Multiply the effective configured ability (default Strength) by pounds per point for effective size. Tiny through Gargantuan use 7.5, 15, 15, 30, 60 and 120 respectively. Include equipped and carried contents once. Show carried weight against capacity, localized in pounds without conversion. Warn only above capacity, without adjusting speed or abilities. Strength 12 at Medium yields 180 lb. Warn at 181, never at 180.

Count coins by denomination as separate stacks across containers. Use `currency.denominations` with integer values in the smallest unit. Copper, silver, electrum, gold and platinum use 1, 10, 50, 100 and 1000. Their respective German and English symbols are KM/CP, SM/SP, EM/EP, GM/GP and PM/PP. A `coin` definition supplies localized names and abbreviations. The currency rule alone supplies weight, normally 50 coins per pound. The `displayItemId` must occur exactly once. Divide the total by its value without exchanging coins.

With 100 GP in a pouch in a stored chest and 20 GP carried, show 120 GP and 0.4 lb. Two gold, three silver and five copper give 235 units, displayed as 2.35 GP or 23.5 SP with a different display choice.

## Equipment

**RULE-013** Ownership, carrying, equipping and attunement are distinct. Evaluate requirements for each effect group. A group requiring equipment stays off while unequipped even if attuned. If it also needs attunement, both must hold. The equipped Homebrew boots grant 5 feet without attunement. A base of 30 becomes 35 only when worn.

Count attuned instances independently of activity and link them from the capacity display. Add active permanent bonuses at the appropriate class thresholds to the selected base. Two attuned items, one worn and one removed, plus ordinary boots use two of three slots. A class bonus of one raises three to four or a custom five to six.

| Synthetic moon shield     | Active effects                      | Slots used |
| ------------------------- | ----------------------------------- | ---------- |
| Removed, unattuned        | None                                | 0          |
| Equipped, unattuned       | +2 AC                               | 0          |
| In carried pack, attuned  | Moonbeam                            | 1          |
| Equipped, attuned         | +2 AC, +1 Intelligence and Moonbeam | 1          |
| Stored at estate, attuned | None                                | 1          |

The shield is a separate example. Other spell grants retain their own availability. See [armor conflicts](mechanics.md) and [item records](persistence.md).

### Size factors example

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

### Attunement example

```json
{
  "mechanic": "attunement",
  "capacity": 3
}
```

### Coin definition example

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

### Currency example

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
