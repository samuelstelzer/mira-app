# Limited uses

[Limited uses (MIR-57)](../../docs/features/b-session-mode.md#spending-resources-and-resting) let a player record expenditure after a turn on paper and [recover uses when the trigger occurs](../../docs/concepts/session-mode.md#keeping-time-across-evenings) (REQ-006). Apply the [resource action rules and shared acceptance cases](../domains/resources.md#recording-resource-actions).

## Spend from a pool

**U1 · Identify the source** Show [hit dice by class and die size](../domains/characters.md#levels-and-decisions), class pools, limited grants, item charges and named counters. Distinguish individual items even when names and rules match. Follow links between the pool and each ability or item that uses it. Updating a shared balance updates all references.

**U2 · Record the cost** Record the positive whole amount used directly, in the pool's unit. Spending a hit die changes the selected supply. Recording a die alone requires no roll or healing entry. [Rest](rest.md) combines die expenditure with any resulting healing. Spending a charge keeps the item and its quantity. [Consuming an item (MIR-10)](../../docs/features/b-session-mode.md#online-play) changes quantity.

When an action specifies costs, apply [the selected option and bindings](../domains/resources.md) including bounds, rank and combined costs. A limited free use consumes its own allowance. A genuinely cost-free option spends nothing. [Spell slots (MIR-9)](spell-slots.md) pay only the slot part, if any. [Casting, abilities and item use](../../docs/features/b-session-mode.md#playing-a-turn) own their effects. Following the same activation from item to spell cannot charge it again.

## Recover outside a rest

**U3 · Record the occasion** Let the player record a known trigger such as dawn for the relevant pool without taking a rest. Show why it applies and how much returns. Apply the configured recovery once for that action. Where a physical result or table ruling determines the amount, ask for the missing input. Never infer an occasion from a phone clock, login, pause, new evening or rest type. [Advancing world time (MIR-73)](../../docs/features/b-session-mode.md#managing-consequences) is separate.

[Personal resources (MIR-24)](../../docs/features/a-character-management.md#first-release--preparing-for-play-and-keeping-a-record) owns counter setup. Use existing rules and configured counters here. Editing custom shared pools, dynamic limits and unusual triggers remains outside this feature.

## Acceptance

**AC-247** Start with three d10 and two d8 hit dice from RULE-071. Record one d8 already spent. After refresh, three d10 and one d8 remain. Current hit points and level history are unchanged. Spending two more d8 fails even with all d10 available. Zero, negative and fractional entries cannot spend or restore dice.

**AC-248** Three abilities share five points and cost one, one and two. Spend two through the third. All three show three remaining. Separately give the pool a minimum of one. Spending two more reaches one. Spending another point fails. With an unknown balance, show the gap and preserve it while spending from an independent pool.

**AC-249** An option requires two costs of one bound to the same pool and one shield charge. With only one point and a full shield, neither cost is paid. With two points and an empty shield, neither is paid either. With two points and one charge, both reach zero together. A second shield with the same name keeps its charge and both items remain.

**AC-250** A feat offers one free use per long rest or one eligible slot. Choose the free use and lose the reply. After reconciliation the allowance is empty and the slot remains. Trying the same option again cannot take the slot. Explicitly choosing the slot for a new use spends one slot only.

**AC-251** A wand has two of five charges and regains two at dawn. Keep watch without resting. Passing midnight on the phone grants nothing. Record dawn in play, lose the reply and reopen. Both devices show four. Spend one, then deliver the earlier reply again. Three remain. At the next recorded dawn reach five. Repeat from four and recover only one. A long-rest-only counter stays spent throughout.

**AC-258** A named counter linked to an ability has three of four uses. Record two uses without invoking the ability. The counter and its link show one of four. A second counter with the same name stays full. Separately preview a wand option costing one to three charges with four remaining. A cost of four is outside that option even though the balance suffices. Choosing three leaves one. A cost-free option leaves all four.
