# Characters

## Identity and origin

**RULE-070** Keep biography independent of mechanical origin. An origin combines species, background, creation rules and decisions. The creation edition is independent of the selected [rule set](context.md). Edition-neutral entries work with either. Creation in 2014 allows neither a 2024 species nor a 2024 background. Creation in 2024 allows all four combinations. Apply these adjustments independently without modifying sources.

- Ignore 2014 species ability increases while retaining other properties such as Darkvision.
- For an older background without increases choose +2 and +1 on distinct abilities or three distinct +1s, each limited to 20.
- Grant a choice of origin feat only if the background supplies none.

A lineage is a species choice referencing independent features with their own choices and effects. Derive creature type from `creatureTypeId`. A half-elf resolves to Humanoid. Keep further classifications such as Goblinoid descriptive until a rule needs addressable tags. Monster definitions may reuse types. Automatic spell targeting lies outside the sheet.

Use fixed or chosen species size consistently for profile and [load](inventory.md). Tiny, Small, Medium, Large, Huge and Gargantuan are closed categories independent of personal height and weight. Missing alignment is distinct from `neutral` and `unaligned`. The other eight values combine lawful, neutral or chaotic with good, neutral or evil in camel case. Localize labels only.

Background choices, effects and starting equipment belong to the background definition. Distinguish initial allocations from current possessions. Point buy, standard array, rolling and experience progress are separate from reading stored inputs.

## Levels and decisions

**RULE-071** Count ordered level entries for total level. Count entries per class for class level. Multiple classes may each have a subclass. Derive hit dice from their classes. Apply cumulative grants at reached levels once. Ranger, ranger, rogue, ranger, rogue with rolls automatic, 6, 5, 7 and 4 gives level five, ranger three, rogue two, 3d10 and 2d8, proficiency +3 and 42 maximum HP with Constitution 14. The first rogue level still requires a roll.

**RULE-072** Store increases as an ability-to-amount map. Check eligible `abilities` and the entire distribution against `allowedDistributions`. Examples include `[[2],[1,1]]`, `[[1]]`, `[[1,1]]` and custom `[[3,1],[2,2]]`. Explain stored choices with their original sources.

For future validation reconstruct the acquisition context in order using permanent contributions, excluding equipment. Compare the uncapped sum against explicit numeric `maximum` when present, otherwise the then permanent maximum for that ability. A fixed limit can be higher or lower and affects only that choice. At permanent 20 with permanent limit 22, +2 succeeds absent a limit and fails with 20. At permanent 18 with a +2 shield, an increase of two to 20 is valid regardless of when the shield was equipped.

## Reference character

**AC-010** Mira Thalwind uses 2024 creation, Medium 2014 half-elf, 2024 Guide (Wegfinderin), ranger five and Hunter (2024). Keep the amulet, shield and multiclass examples separate.

| Ability      | Base | Guide | Level four | Result | Modifier |
| ------------ | ---- | ----- | ---------- | ------ | -------- |
| Strength     | 12   | 0     | 0          | 12     | +1       |
| Dexterity    | 13   | 2     | 1          | 16     | +3       |
| Constitution | 14   | 0     | 0          | 14     | +2       |
| Intelligence | 10   | 0     | 0          | 10     | +0       |
| Wisdom       | 13   | 1     | 1          | 15     | +2       |
| Charisma     | 8    | 0     | 0          | 8      | −1       |

A starting d10 and rolls 6, 5, 7, 4 yield cumulative HP of 12, 20, 27, 36 and 42. Equipped +1 studded leather with no shield gives 12 + 1 + 3 = 16 AC. Dexterity yields initiative +3. Boots increase 30 feet to 35. These are expected outputs of [Mechanics](mechanics.md), never parallel stored totals.
