# Short and long rests

[Rest (MIR-58)](../../docs/features/b-session-mode.md#spending-resources-and-resting) lets the player [compare recovery on a phone](../../docs/concepts/session-mode.md#finding-what-matters-on-a-phone) before recording one short or long rest (REQ-006). Apply the [resource action rules and shared acceptance cases](../domains/resources.md#recording-resource-actions).

## Preview and confirm

**T1 · Choose the rest** Start from the character's current state. Name the rest type and show before and expected after values together for hit points (HP), hit dice, [spell slots by rank and pool](spell-slots.md) and [other limited uses](limited-uses.md). Explain the source, rule or override behind each change and why a spent resource stays spent. Apply each distinct pool's configured rule once, even when several abilities reference it. Evaluate the selected type directly. A long rest does not run a second, short rest.

**T2 · Resolve choices** Apply known consequences to the preview. Ask when a choice, physical result or table ruling matters. For example, show available hit dice, let the player choose which to spend and account for the healing determined at the table. Recalculate from the same starting values when choices or rest type change. Keep unknown values visible. Explain any missing input needed to establish an effect before applying it. Never assume a full refill or invent a roll.

**T3 · Commit together** Show the complete proposed effect before explicit confirmation, including any [start or resume](personal-session.md#starting-a-session). Opening, comparing and cancelling leave the character and session unchanged. Recheck the proposal against current play and the affected values and rules. If the result has changed, show the difference and require fresh confirmation. Apply one rest with all its consequences or none. A rejected or repeated request cannot spend another die, heal twice or leave a partial refill.

## Boundaries

**T4 · Health** [Damage and healing (MIR-1)](../../docs/features/b-session-mode.md#managing-consequences) owns HP changes, temporary HP and the [Bloodied indicator](../../docs/glossary.md#players-and-play). Use the same health outcome in preview and on confirmation. Keep temporary HP separate from ordinary healing. The exact treatment of zero HP, temporary HP expiry and any special healing modifiers follows the applicable health and rest rules. This feature defines no defaults for those cases.

**T5 · Other events** A [pause or finish](personal-session.md#finishing-a-session) never takes a rest. A rest leaves play active. [Dawn](limited-uses.md#recover-outside-a-rest) can occur independently. A rest alone gives no evidence that dawn passed. How to advance world time outside combat remains with [personal time (MIR-73)](../../docs/features/b-session-mode.md#managing-consequences). Preparing spells and configuring counters on the sheet remain [character maintenance](personal-session.md#gameplay-and-corrections). A rest never silently selects new spells or changes a pool's definition.

## Acceptance

Use the following synthetic rules for these examples only. Start each run from the Before column. There are no temporary HP or other healing effects. The short rest spends one d8 with a physical result of four and a bonus of two. The long rest restores all ordinary HP and one spent die. Both rest types restore pact slots and focus. Only a long rest restores shared slots and the named counter.

| Pool                              | Before | Short rest | Long rest |
| --------------------------------- | ------ | ---------- | --------- |
| H · Ordinary HP                   | 16/40  | 22/40      | 40/40     |
| D · Hit dice (d8)                 | 2/4    | 1/4        | 3/4       |
| S · Shared rank one               | 1/4    | 1/4        | 4/4       |
| P · Pact rank one                 | 0/1    | 1/1        | 1/1       |
| F · Focus shared by two abilities | 1/3    | 3/3        | 3/3       |
| C · Named counter                 | 0/2    | 0/2        | 2/2       |
| W · Dawn-only wand                | 1/5    | 1/5        | 1/5       |

**AC-252** Preview the short rest. Remove the die choice and verify 16 HP and two dice. Select it again and verify the short column. Switch to long and verify the long column from the original values. Cancel. Refresh on another device and verify the entire Before column and no activity.

**AC-253** Confirm the short rest. Verify the short column immediately and after reopening. Bloodied clears. Both linked abilities show three focus points. Repeat with 38 HP before the rest. The selected die is spent once, HP stop at 40 and no excess becomes temporary HP. With no die left, the same die choice is unavailable while recovery independent of dice remains possible.

**AC-254** Confirm the long rest and drop the response. Show the whole result as unconfirmed. Reconcile after reopening. Both devices show the long column with three dice, one rest and the same active evening. Spend one restored slot. A late reply cannot refill it. In a separate run reject the rest before saving. Verify the entire Before column and no rest.

**AC-255** Preview the short rest. Another device spends the last two dice before confirmation. Reject the old choice without healing or restoring focus or pact slots. Show zero dice and the changed proposal. Discard preserves the new state. In a separate run confirm a revised short rest without dice. Only pact slots and focus recover.

**AC-256** Pause with the starting values. Preview a long rest and cancel. Stay paused. Finish directly, wait overnight and start another evening. The entire Before column remains. Separately confirm resuming with that long rest. Verify one resume, one rest and the long column. No wand charge returns until its own trigger.

**AC-259** Override the named counter to recover on either rest. Preview a short rest without selecting dice. Verify recovery from zero to two and the override as its reason. In a separate run, require a physical result for the selected die and leave it blank. Explain the missing result. Neither healing nor die expenditure is confirmed. Enter four and verify the short-rest preview before deciding.
