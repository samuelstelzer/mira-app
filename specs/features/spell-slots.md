# Spell slots

[Spell slots (MIR-9)](../../docs/features/b-session-mode.md#online-play) let a player [check a phone between turns](../../docs/concepts/session-mode.md#finding-what-matters-on-a-phone), record one slot spent at the table and see what remains (REQ-006). Apply the [resource action rules and shared acceptance cases](../domains/resources.md#recording-resource-actions).

## Choose a slot

**S1 · Find the right pool** Show remaining and maximum slots for each granted rank, including exhausted ranks. Follow the [slot tables](../domains/resources.md#spell-slots) for capacity. Show shared slots once across classes and pact magic separately even at the same rank. Distinguish an exhausted rank from one never granted. Keep extra uses from items and features in [their own pools](limited-uses.md).

**S2 · Spend one** Choose the pool and actual slot rank used. Spend exactly one there. No spell, target, roll or complete turn is required. Show the updated count wherever that pool appears. A higher slot, pact slot or limited free use is never an automatic substitute. [Rest recovery](rest.md) uses each pool's own rule.

**S3 · Keep spell choices** Spending changes neither [preparation (MIR-23)](../../docs/features/a-character-management.md#first-release--preparing-for-play-and-keeping-a-record) nor permanent grants, favourites or maximum-based availability. A [rank preview](../domains/spells.md#detail-and-preview) never pays a cost. [Casting (MIR-76)](../../docs/features/b-session-mode.md#playing-a-turn) owns the spell and its effects. When recording a cast, its chosen cost is paid once without a second manual spend.

## Acceptance

**AC-243** Use the wizard 1 and 2024 ranger 3 example from RULE-052. Start with four first-rank and two second-rank shared slots and a separate second-rank pact slot. Record a second-rank shared spend without choosing a spell. Refresh on another device. Show four of four, one of two and one of one respectively. Spend the pact slot there and refresh the phone. Only pact magic now shows zero.

**AC-244** With the last first-rank shared slot, a higher slot and a feat use left, preview a higher rank and return. All three remain. Spend the first-rank slot and try again. Show zero remaining and explain why the same spend is unavailable. The higher slot, feat use, prepared list, always-prepared grant and favourite stay intact. The qualifying spell still passes the availability filter. Repeat with the 2014 ranger example from RULE-052. No second-rank shared slot is granted.

**AC-245** With three slots, prepare a first spend and cancel. No evening starts. Confirm on a second attempt. The starting state has three and the active character has two. Separately run the [pause and lost reply case (AC-103)](personal-session.md#pausing-and-resuming). During a pause, directly correcting three to two instead leaves play paused with no use.

**AC-246** Prepare the last slot while paused. Another device corrects it to zero. Reject the combined resume and spend, show zero, retain the rank for review and keep the pause. Separately have two active devices spend the same last slot as distinct actions. Exactly one succeeds. A stale response cannot restore that slot or charge another pool.
