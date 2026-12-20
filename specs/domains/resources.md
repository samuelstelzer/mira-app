# Pools, costs and slots

**RULE-050** Embed resource definitions at their source under stable local keys. Include translated names, descriptions, units, origin, maximum rule, optional minimum and recharge condition such as rest or dawn. Use fixed values, proficiency bonus, ability modifier, class or total level, threshold table or a supported formula such as five times class level. No arbitrary expressions. Show maximum and recharge condition. Session play owns spending and recovery.

Show a shared pool once with links in both directions. Three actions may cost one, one and two points from the same five. A feature defines activation and effect. Each grant defines its own cost options.

| Reference   | Resolution                                                                                                                          |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `source`    | Key on the actual source. Two shields have separate `charges`.                                                                      |
| `class`     | Full class ID and key such as `focusPoints` identify the character's class pool.                                                    |
| `spellSlot` | Shared pool for the specified rank. Keep pact magic separate.                                                                       |
| `input`     | Resolve declared `resourceInputs` through explicit `resourceBindings` of this grant. Never search ancestors or create another pool. |

**RULE-051** Resolve costs to pools, sum each pool's costs within an option, then check every sum against maximum. Any legal variable assignment within bounds suffices. One feasible alternative is enough. Support fixed, bounded variable, combined, rank-dependent, alternative and zero-cost uses. A limited free use still costs its own capacity. Explain effects of different costs. Complex conditions remain prose.

A direct protection reaction can use two moon points from a blessing or one shield charge. In the separate nested moon magic example bind `energy` to shield charges or blessing `moonPoints`. Summoning costs two and protection costs one from whichever pool is bound.

## Spell slots

**RULE-052** Count classes currently granting spellcasting. Attribute a subclass to its parent once, preserving the subclass as source. Isolated spells from items or feats never add a class. A `FeatureGrant` with `mechanic` selected by the spellcasting feature supplies `ability`, `spellSlots` and `casterLevelContribution`. Place it at the granting level in class progression. Do not duplicate it on later levels.

One casting class uses its own table at class level. With two or more use only the selected `multiclassSpellSlots` table. Each edition-specific contribution divides class level by a positive integer and rounds up or down as configured before summation. No character-wide edition switch. Choose the highest reached `levelFrom`. Each row replaces the previous mapping completely. Missing ranks grant zero. Replacing the shared table leaves contribution rules unchanged. Separate pact magic and extra item or feature uses.

With wizard 1 (2024), ranger 3 (2014) contributes one after rounding down, giving caster level two and three first-level slots. Ranger 3 (2024) contributes two after rounding up, giving caster level three with four first- and two second-level slots. See [spell grants](spells.md).

### Caster contribution example

```json
{
  "casterLevelContribution": {
    "divisor": 2,
    "rounding": "up"
  }
}
```

### Shared slots example

```json
{
  "mechanic": "multiclassSpellSlots",
  "progression": [
    { "levelFrom": 1, "value": { "1": 2 } },
    { "levelFrom": 2, "value": { "1": 3 } },
    { "levelFrom": 3, "value": { "1": 4, "2": 2 } },
    { "levelFrom": 4, "value": { "1": 4, "2": 3 } },
    { "levelFrom": 5, "value": { "1": 4, "2": 3, "3": 2 } }
  ]
}
```

### Spellcasting grant example

```json
{
  "key": "spellcasting",
  "featureId": "core:feature:spellcasting:2024",
  "parameters": {
    "ability": "wisdom",
    "spellSlots": [
      { "levelFrom": 1, "value": { "1": 2 } },
      { "levelFrom": 2, "value": { "1": 2 } },
      { "levelFrom": 3, "value": { "1": 3 } }
    ],
    "casterLevelContribution": {
      "divisor": 2,
      "rounding": "up"
    }
  }
}
```
