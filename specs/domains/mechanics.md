# Mechanics

Use the [pure packages](../../docs/adr/0031-purity.md) through the [shared calculation](../../docs/adr/0032-calculation.md). Pass resolved inputs explicitly. Keep helpers private by default. Label contributions with their actual sources and calculation steps, independently of display language. Repeating a calculation before and after a different case must preserve results, explanations and all nested inputs.

## Abilities and progressions

**RULE-080** Start with base and additive contributions. Apply the highest active floor only if higher. Then cap at `max(abilityScoreMaximum, permanentAbilityScore)`. The latter is base plus valid permanent changes excluding equipment. Finally take `floor((score - 10) / 2)`, including negatives. Recalculate dependent values. A +2 bonus on 14 followed by a floor of 19 gives 19 and +4. Multiple floors never add.

The selected maximum rule supplies `default` (normally 20) and optional per-ability replacements in `abilities`. A custom 22 default can specify Intelligence 16. Add permanent cap changes and then active equipment cap changes independently of score bonuses. Protecting earned scores never relaxes [future choice validation](characters.md).

**AC-011** A permanent 21 earned under an explicit limit of 30 survives a general cap of 20. Equipping +2 alone still gives 21. Raising the cap by two as well gives 22. Raising it by four instead gives 23. Removing equipment restores 21.

**RULE-081** Validate nonempty `LevelProgression<T>` sequences before evaluation for both origins. Require strictly increasing, distinct positive integer `levelFrom` thresholds and correctly typed values. The mechanic owns the allowed range. Do not impose a universal level 20 ceiling. Values can decrease or repeat. After a grant becomes available resolve the highest reached inclusive threshold. Return `undefined` below the first and distinguish explicit zero. Reject a proficiency progression without level one.

Use total level for cantrips and proficiency. Default bonuses at 1, 5, 9, 13 and 17 are +2 through +6. Test both sides of each transition and the final range. Use class level for class damage, pool growth and attack counts. See [caster levels](resources.md).

## Health

**RULE-082** Use the starting class's maximum die on the first character level. Each later level records an original integer roll or an explicitly identified fixed gain before modifiers from one through the hit die maximum of the class chosen for that level and a nonnegative integer adjustment, even zero. On advancement calculate the adjustment once as `max(0, gainMinimum - roll - permanentModifier)`, normally minimum one and Constitution. Exclude equipment at acquisition. Never store the old modifier or recalculate the adjustment from present conditions.

When reading an incomplete [level history](persistence.md#character-document), an explicitly unknown gain stops the running sum. Leave the maximum unknown and retain the other calculations. Apply an equipped item's positive `constitutionBonus` before computing the modifier, respecting the effective ability limit. Count the permanent `once` contribution once and `perLevel` on every level, including the first.

Sum the starting maximum, rolls and stored adjustments. Add the current effective modifier once per level plus applicable permanent bonuses once at their specified frequency. With a d10, permanent Constitution 8 and second roll one, store adjustment one. Total HP are 10, or 12 with a shield raising Constitution to 10. Removing it restores 10. A permanent increase to 10 yields 12 independently. Mira's amulet setting a minimum of 19 gives 32 + 5 × 4 = 52 HP.

## Armor, initiative and movement

**RULE-083** The [item definition](compendium.md) supplies `armorClass`. [Equipment state](inventory.md) selects the worn formula or, if none, the rule's `unarmored` formula. Never substitute unarmored merely because it scores higher. Reject two equipped armor formulas in either order at both the read boundary and calculation. Retain unequipped armor.

Use `ArmorClassParameters` with `base` and `modifiers`. Each `ArmorClassModifierParameters` specifies an ability and optional upper bound on its modifier. Retain negatives. Examples are 10 + Dexterity unarmored, 12 + Dexterity light, 14 + Dexterity capped at +2 medium, 18 alone heavy or a custom 12 + Dexterity + Wisdom. Add active bonuses separately once. If later classes or magic introduce competing legal formulas compare complete totals including applicable bonuses. Among 13, 15 and 16 use only 16. No saved formula choice.

**RULE-084** Initiative uses exactly one configured modifier, normally Dexterity, possibly Wisdom, plus permanent bonuses. Report signed values including zero. Show only walking speed in the overview and all present walking, flying, swimming, climbing and burrowing modes in detail. Use feet in both languages. Sum base and active contributions exactly, independent of order even for large cancelling bonuses. Fail on an unsafe final integer and retain the last valid display on refresh. Session conditions stay separate.

## Effects

**RULE-085** Resolve selected replacements before activation. A chosen `moonPath` replacing `rangerKnowledge` removes that grant's Survival bonus and prerequisite eligibility, adds its Perception effect and preserves replacement provenance. Merely offering the choice changes nothing. Resolve `replaces` within the immediate owner. Independent grants survive.

Evaluate all requirements within each group together and groups independently. Derive `requiresAttunement` from any group requiring it. Include inactive groups and typed description effects when deriving this flag. Never execute their prose or use the flag to disable unrelated groups. A group without `carried` is independent of location unless its own conditions imply otherwise. The [shield](inventory.md) requires equipment for AC, both equipment and attunement for Intelligence, and carrying plus attunement for Moonbeam.

Dispatch by effect `type`. Restrict modifiers to valid targets and operations. Score supports add and minimum. Cap, AC, initiative, movement by mode, sense range by sense ID and spell damage by spell ID support additions. Distinguish trained skills, saves, HP maximum, attunement capacity and attack roll or damage targets. A modifier is separate from calculated ability modifiers and armor parameters.

Take the longest active fixed Darkvision range, retaining lesser contributions for explanation. Only then add explicit enhancements, e.g. 30 feet from Ring of Night to existing vision. Never grant a sense solely from an improvement. Distinguish resistance, immunity and vulnerability by damage type. Poison damage immunity alone implies no condition immunity. Retain precise scope and separate situational advantage or disadvantage from permanent totals.

### Hit points example

```json
{
  "mechanic": "hitPoints",
  "ability": "constitution",
  "firstLevel": "hitDieMaximum",
  "gainMinimum": 1
}
```

### Unarmored formula example

```json
{
  "mechanic": "armorClass",
  "unarmored": {
    "base": 10,
    "modifiers": [{ "ability": "dexterity" }]
  }
}
```

### Medium armor example

```json
{
  "armorClass": {
    "base": 14,
    "modifiers": [{ "ability": "dexterity", "maximum": 2 }]
  }
}
```

### Initiative example

```json
{
  "mechanic": "initiative",
  "ability": "dexterity"
}
```

### Passive Perception example

```json
{
  "mechanic": "passivePerception",
  "base": 10,
  "skillId": "core:skill:perception"
}
```

### Protection and disadvantage example

```json
[
  { "type": "damageResistance", "damageTypeId": "core:damage-type:fire" },
  { "type": "disadvantage", "target": { "type": "skillCheck", "skillId": "core:skill:stealth" } }
]
```
