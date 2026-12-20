# Trace bonuses and compare actions

## Training

**REQ-030** Show all six saves using effective modifiers, explicit save proficiency and permanent sourced bonuses. Add proficiency exactly once when trained. Do not infer training from prose. With only Strength and Dexterity trained, [Mira](../domains/characters.md#reference-character) has +4, +6, +2, +0, +2 and −1 respectively in ability order. Raising Constitution to 19 also changes its save to +4 and maximum HP to 52.

Show the fixed standard ability from each of the 18 skill entries. Use explicit proficiency ranks, independently of saves. Add permanent bonuses with sources. Show passive Perception alone as the configured base (normally 10) plus the complete referenced skill bonus once. Overview and skills agree.

**AC-040** With Dexterity 16 and proficiency +3, Stealth shows +3 untrained, +4 with half proficiency rounded down, +6 trained and +9 with expertise. Changing skill rank leaves the Dexterity save at +6.

Identify sources for languages, tools, armor, shields, weapons, instruments, games and vehicles. Support categories and individual weapon or armor types. Apply skill ranks to tools, instruments and games. Keep mastery independent.

## Features

**REQ-031** Show species, class, subclass, background, feat, item and individual sources together. Include names, summaries, full descriptions, edition, localized publication references, acquisition level, choices and replacements. Link passive bonuses, training, movement, attacks, spells and [pools](../domains/resources.md). Each capability owns its activation (passive, action, bonus action, reaction, no action, part of an action, timed or automatic). Include trigger, duration, concentration, range, area and restrictions such as once per turn. Show per-grant costs. Do not adjudicate triggers or action economy.

**AC-041** Trace a blessing's 60-foot Darkvision, embedded +1 Perception, moonlight action and protection reaction to that blessing. Resolve independent actions as feature entries and the sense by its ID. With active ranges 60, 120 and 90 feet show all three contributions and 120 effective, then 150 with a +30 enhancement.

Summarize fire resistance, poison damage immunity, cold vulnerability and immunity specifically to magical sleep with sources. Show advantage against charm at the shared saves section, smell-only Perception advantage at the skill and Stealth disadvantage only while the relevant armor is worn. Explain inactive conditions. Leave numerical bonuses and passive values unchanged. Show attack conditions directly on attacks.

## Attacks

**REQ-032** Combine equipped weapons, unarmed, natural, class, feat and custom attacks. Include [spell grants](../domains/spells.md) exactly when available and either requiring an attack roll or starred on that source. Filters and preview rank never change this list. Show range, source, applicable attack or save DC and separate typed damage components without rolling. Apply permanent bonuses automatically. Label situational bonuses with conditions.

Use the best allowed ability in overview. Show both finesse alternatives in detail, each using one ability consistently for attack and designated damage. Apply proficiency to eligible attack rolls once, never to damage. Reuse the source's spell attack or save DC without adding contributions again.

**AC-042** Mira's trained rapier uses Dexterity +6 to hit and 1d8 + 3 damage. Strength gives +4 and 1d8 + 1. A one-handed longsword uses Strength. On a magic +1 sword apply +1 once to attack and only to slashing damage. Its separate 1d6 fire receives neither Strength nor that bonus even if the components reorder. Target stable local keys.

**AC-043** Distinguish a 2d10 spell attack, an 8d6 save spell and two independent 1d10 Eldritch Blast attacks at level five. Extra weapon attacks never multiply one hit's damage or spell attacks. For three 2d6 attacks with +2, `perAttack` gives three × (2d6 + 2), `perCast` gives three × 2d6 plus two once without assigning a hit, and `oncePerTurn` adds only a conditional note. Increasing the count multiplies only the first bonus.

A weapon definition describes its mastery. A stored choice at the granting source selects weapon types for both identical instances. Training alone never activates mastery. Display usable mastery, description and source on the matched attack. Keep the property readable in weapon details even when inactive.
