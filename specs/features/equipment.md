# Equip and attune items

With [Equipment (MIR-22)](../../planning/Features/MIR-22-equipment.md), I can change what I wear or attune, see which values and options change and correct a mistake on the same character. The [character management concept](../../docs/concepts/character-management.md#understanding-and-playing-the-character) and [first release scope](../../docs/features/a-character-management.md#first-release--preparing-for-play-and-keeping-a-record) apply before and during play.

## Choose an instance

- **R01** Start from an owned [inventory entry](possessions.md#receive-and-identify-an-item). Distinguish copies even when they share a name and definition. Show which copy is equipped and which is attuned. Let the player equip, unequip, attune or end attunement on that copy. Never use a definition, label or list position as the target.
- **R02** Keep equipment and attunement independent under [RULE-013](../domains/inventory.md#equipment). Taking an item off keeps it in the inventory and preserves attunement. Ending attunement leaves the item equipped if worn. Neither operation changes quantity, spends charges, casts a spell or resets remaining uses.

## See what changes

- **R03** Evaluate each [effect group](../domains/mechanics.md#effects) independently against the selected instance. Require all its conditions together. An attunement requirement in one group cannot disable a separate equipment-only bonus. Apply each active contribution once. Leave unknown or descriptive properties unevaluated.
- **R04** Show the resulting values, affected actions and spell availability on the sheet and in play. Use [one calculation](../../docs/adr/0032-calculation.md) for all views. Identify the contributing copy and distinguish active contributions from unmet requirements. Keep grants from other sources independent. Preserve separate personal adjustments and the underlying calculation.
- **R05** Count each attuned instance once even when unequipped or granting nothing. Show used and available capacity and let the player inspect the counted copies. Use the selected base and applicable permanent bonuses at the character's current class levels. Recalculate when the basis changes.

## Resolve conflicts and correct mistakes

- **R06** Identify known rule conflicts and their consequences before confirmation. For excess attunement, show the proposed count and capacity. Allow cancellation, correction or an explicit exception. Keep an accepted excess visible, counting every attuned item and evaluating its groups normally. Never displace another item, increase the capacity or change a general rule implicitly.
- **R07** Preserve [armor integrity (RULE-083)](../domains/mechanics.md#armor-initiative-and-movement). Two equipped armor formulas cannot be saved together, even as an exception. Identify the conflict and let the player take off the first armor before putting on the other. Keep both owned. An additive shield bonus supplies no competing formula.
- **R08** Let the player correct a mistaken state by changing that same copy again. Show the resulting gains and losses. Cancelling leaves the last confirmed state. Correcting equipment does not reverse previous play, alter permanent choices or automatically adjust an independent recorded total.

## Save and recover

For a copy providing a walking speed bonus, armor formula or additive Armor Class bonus, send `POST /api/character/equipment` with both session cookies, the original `X-Mira-Session` and `X-Mira-Character`, same origin and `X-Mira-Request: set-equipment`. Send the full item UUID as `item`, its current `equipmentBasis` as `basis`, a fresh operation UUID as `operation` and the desired boolean `equipped`. Keep all four fields unchanged for reconciliation. The [HTTP contract](../openapi.json) returns a decision without a created item or calculated values. Refresh after a decision. A new confirmation after review uses a new operation.

- **R09** Apply [online saving](read.md#changes-during-refresh) and [account protection](read.md#loss-of-access). For each attempt the server checks the original owner, character, instance, relevant revisions and, during play, the intended evening and status. Recheck the [applicable definitions and prerequisites](../../docs/adr/0025-validation.md), including other equipped or attuned items and capacity. Persist the validated state together. Never store derived totals.
- **R10** Mark provisional equipment, slots and effects together. Block dependent changes while the result is unresolved. On rejection restore the confirmed result, explain why and retain the input for correction. Reconcile a lost reply once by operation identity. Recheck an unapplied change against current conditions before retry. Stop for review on conflict. Never replay a toggle against a newer state or substitute another copy.

## Acceptance criteria

Start each case with an independent synthetic character. Compare confirmed state, sources and derived results after reopening and on a second authorised device after refresh.

- **AK01 · Walking speed** Start at 30 feet with two unequipped pairs of the same Homebrew boots. Equip the second without attunement. Show 35 feet with exactly one active +5 from that pair. Take it off and verify 30 with no active bonus. Equip the first and see 35 with the source changed to the first. Neither pair uses a slot. Use the same source as [the navigation case (AC-030)](sheet.md#acceptance-criteria).
- **AK02 · Moon shield** Start with the [synthetic shield](../domains/inventory.md#equipment) carried and unattuned, Intelligence 12 and no other bonuses. Equip it for +2 Armor Class alone. Attune for one slot, Intelligence 13 and the shield's Moonbeam. Take it off. Both bonuses disappear while its spell and slot remain. End attunement to free the slot and lose only that grant. A separate class grant stays available throughout.
- **AK03 · Dependent values** With the [reference character](../domains/characters.md#reference-character) at Constitution 14, apply the amulet's active minimum of 19. Verify modifier +4 and maximum hit points 52. Remove its contribution and verify 14, +2 and 42. Rolls and permanent choices are unchanged. Keep a separately recorded total distinct from either calculation.
- **AK04 · Slots** With two attuned copies of one definition, one worn and one removed, plus ordinary boots, show two of three slots used. Open each counted copy separately. At the class threshold for one extra slot show two of four. With a configured base of five the same bonus gives six. Ending attunement on the worn copy leaves it equipped and only the other counted.
- **AK05 · Exception** At three of three, propose a fourth attunement. Cancel and keep three. Repeat and deliberately accept four of three. Reopen to see the excess and all four counted. End one attunement and verify the warning clears at three of three.
- **AK06 · Armor** At Dexterity 16 wear +1 studded leather for Armor Class 16. Attempt to add armor with a fixed formula of 18. Reject without losing the leather or changing 16. Remove the leather for 13, equip the second for 18 and reject the reverse conflict. An independent active +2 shield bonus now gives 20.
- **AK07 · Reconciliation** Submit equipping the second pair at 30 feet and show 35 pending. Reject and restore 30. Separately lose the reply and restart with the same account. Exercise both an existing success and a safe retry. Each yields 35, one changed copy and one revision increase. A stale refresh cannot restore 30.
- **AK08 · Competing edits** From two of three slots, attune different copies on two devices. Save one first. The other requires review of four of three before any exception. Separately remove the intended copy before an unapplied change retries. Explain that the target is gone and leave its identical replacement untouched.
- **AK09 · Access and input** On phone and desktop, equip and correct by touch and keyboard in both languages with visible focus. During an interruption retain the authorised last snapshot and block new saves. Fail a foreign target without revealing its state. Revocation hides the affected data and stops retries, including after a late success.
- **AK10 · During play** Equip a synthetic wand that grants an action while held and has two of five charges left. Verify the action becomes available on the sheet and in play. Correct the equipment choice by taking it off. Its action becomes unavailable in both views. The wand remains owned with two charges, including after the evening ends.

## Boundaries

[Possessions (MIR-21)](possessions.md) owns receipt, counts and removal. [Sheet navigation (MIR-3)](sheet.md#views) owns details and return paths. [Value explanations (MIR-4)](actions.md) own deeper breakdowns and attack comparisons. [Character management](../../docs/features/a-character-management.md#feature-boundaries) separately covers general editing (MIR-16), personal adjustments (MIR-101), defining individual effects (MIR-103) and money (MIR-104).

[Session mode](../../docs/features/b-session-mode.md#online-play) owns spending, consumption, item use and undoing play actions. Comparing equipment, saved sets, editing rule parameters, containers, stored belongings and carrying capacity come later. No set weight or encumbrance decision follows from equipping an item.
