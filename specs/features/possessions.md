# Manage possessions

With [Possessions (MIR-21)](../../planning/Features/MIR-21-possessions.md), I can enter what my character owns, find a particular copy and keep the count right as things change hands. The [character management concept](../../docs/concepts/character-management.md#playing-and-keeping-a-record) and [first release scope](../../docs/features/a-character-management.md#first-release--preparing-for-play-and-keeping-a-record) cover preparation and play on the same character.

## Receive and identify an item

- **R01** Start with the current inventory, including an empty one. Receive an item without starting an evening. Use the exact item definition in the character's [rule context](../domains/context.md#rule-context), including origin and applicable edition. Distinguish variants before selection. Recalculation never awards starting equipment again.
- **R02** Follow [ownership (RULE-010)](../domains/inventory.md#ownership-and-location) and [item identity (RULE-103)](../domains/persistence.md#independent-rows). Each individual or stack has its own stable identity and revision and exactly one definition. Receiving two non-stackable items creates two individuals of quantity one. Keep them separately selectable even with identical names. Show enough context to tell copies apart throughout selection, review and confirmation.
- **R03** Allow a short description alone for an [unidentified item](../../docs/concepts/session-mode.md#making-room-for-surprises). Use a valid character-local definition for what is known. Keep missing weight, value and properties unknown. Never infer effects from text. Let the player fill in details manually or correct a mistaken definition on the same entry. Preserve compatible local details, including the original description. Show affected choices and effects before confirmation. Require resolution of incompatible state and reject an unresolved reference without changing the entry.

## Find the right entry

- **R04** Show the local name with the translated type when known. Allow naming and categorising an entry without editing its shared definition. Search by visible name or type and find an unidentified item by its description. Allow sorting by name and category. Distinguish no matches from an empty inventory and allow clearing the search.
- **R05** Keep selection tied to the entry through sorting, translation and refresh. Searching, inspecting, changing language and sorting leave possessions and game state unchanged. If a target disappears, explain its absence. Never switch to another copy.

## Change the count or give something away

- **R06** The definition determines stackability. Allow receiving into a compatible stack or recording a distinct stack. Increase only the selected stack. Never combine entries by name or lose distinct local state. Show the prior and resulting count. Known counts of owned entries are positive whole numbers. Keep an unknown stack count explicit under [AC-004](../../docs/product.md#synthetic-acceptance-scenarios). Allow recording a known count later. Require a known count for arithmetic.
- **R07** Distinguish giving away a number of units from correcting the recorded total. Giving away the last unit or a whole entry ends possession. Allow removing a mistaken entry as a correction. Identify the target and show losses before confirmation, including [equipment and attunement](equipment.md) and their effects. Apply the whole change together. Cancellation leaves everything intact. No recipient account, payment, consumption or action on another character is implied.
- **R08** Use the same inventory on the sheet and in play. Changing a quantity or correcting a name never spends a use, triggers healing or equips an item. Reopening the character, recalculating it or ending the evening preserves the confirmed inventory.

## Save and recover

- **R09** Follow [online refresh and saving](read.md#changes-during-refresh) and [access protection](read.md#loss-of-access). Check the original account, character, affected entries, definitions and revisions on the server, including the intended evening for play. Save only valid changes together. Advance each changed record's revision once. Keep the last confirmed state and editable input on rejection. Protect drafts and distinguish saving, rejection and an unknown outcome.
- **R10** Reconcile each submitted operation by its original identity, including receipt of a new copy. After a lost reply automatically retry a known unapplied, unrejected operation if still safe. Stop on conflict and show the current state and intent. Then require explicit review before reapplying any unapplied change. Never infer success from a matching count. During an interruption keep the authorised open sheet readable. Allow no new offline changes.

## Correct an existing stack

Use the [snapshot](read.md#snapshot) and [OpenAPI contract](../openapi.json). Send `POST /api/character/count` from the configured origin with both cookies, `X-Mira-Request: correct-count`, the verified `X-Mira-Session` and the original `X-Mira-Character`. Send the item UUID in `item`, its opaque `basis`, a fresh UUID in `operation` and the integer `total` from 0 to 2,147,483,647. Zero removes the row. A positive unchanged count leaves its revision intact.

An authorised sheet response supplies `X-Mira-Count-Key` for [protected local drafts](../../docs/adr/0052-counts.md). Never persist the key. After a [verified return](personal-access.md#implemented-session-api) and a fresh read, repeat only operations that were already confirmed and have no definite outcome.

A recorded outcome is `saved`, `conflict`, `invalid` or `unavailable`. Foreign and missing entries are equally unavailable. Repeating the identical operation [reconciles its outcome](../../docs/adr/0052-counts.md) before any new effect. Refresh the authorised sheet to show the current count. A new confirmation after conflict requires a new operation and the reviewed basis.

## Record a stack before play

The sheet lists available plain stack definitions in `stackOptions`, including translated names, origin, edition for published items, definition ID and an opaque basis. An owned item may carry a separate `localName`. Keep that name unchanged when translating its type. Only owned items contribute to the character calculation.

Use the [same endpoint and headers](#correct-an-existing-stack) with `amount` instead of `total`. Include the selected `definitionId` and a fresh `operation`. For a separate stack, use `item: "new"` and the option basis. For an addition, send the existing item UUID and its item basis. Send a positive integer. The resulting total must fit the same limit as a correction. The server calculates the result against the checked basis.

The response for a saved new stack includes its server-assigned `item` UUID. A retry of that exact operation returns the original identity even when inventory has since changed. Refresh before showing the current state. On conflict, review the increment against the current count. If the selected stack now refers to a different definition, discard the draft and select again.

## Record an individual

The sheet lists named plain items without spells or equipment effects in `copyOptions` when `stackable` is absent or false. Each option has the [same fields as a stack option](#record-a-stack-before-play). Choose by origin and applicable edition. The fixed quantity is one.

Send the [addition request](#record-a-stack-before-play) with `item: "new"`, `amount: 1`, the chosen definition ID and its basis. A separate confirmation uses a fresh operation. Keep the returned item UUID for identification. Reconcile a lost confirmation using the original operation, even when a matching sword is already visible. Neither a different amount nor an addition to an existing individual is valid.

## Acceptance criteria

Use independent synthetic fixtures. For saved changes verify the same entries, counts and references after reopening and on a second authorised device after refresh.

- **AK01 · Copies** From empty, receive two longswords of one definition. Give the second the name Mondsplitter and a different category. Verify the first is unchanged. Remove the first as a correction. Only the second remains, with the original second identity and quantity one. Reject a single individual of quantity two.
- **AK02 · Find** Start with two swords in different categories, one named Mondsplitter. Search by Langschwert, sort by category and select Mondsplitter. Clear the search and switch to English. Verify Mondsplitter (Longsword) is still selected. Search by its name, then an absent term, then clear and sort by name. Both entries return without a revision change.
- **AK03 · Unknowns** Record “warm crystal” and find it by description. Verify no weight, price or power is invented. Identify it later, keeping its identity and description. Separately switch languages with an unknown arrow count. It stays unknown. Giving away two needs a count first. Set it to twenty, then give away two and verify eighteen.
- **AK04 · Quantities** Start with three ordinary potions, one greater potion and five rations. Receive two into the first stack, give away one and correct the total to two. Verify five, four and two in order, with one greater potion and five rations throughout. Reject a fraction, a negative count and giving away three of the remaining two. Give away both. No ordinary potion or zero-count entry remains and hit points never change.
- **AK05 · Departure** Give away equipped starting boots worth five feet of walking speed. Cancel once and retain 35 feet. Confirm and verify 30 feet, no boots and no automatic replacement on recalculation. In a separate case removing an attuned item releases its slot and removes only its grants.
- **AK06 · Wrong definition** Correct a mistaken 2024 choice to an available 2014 item on one of two copies. Only its reference and dependent results change. Repeat with a missing target, a non-item and a foreign local definition. Reject each without substitution or partial changes. A missing required definition on read remains an integrity error.
- **AK07 · Concurrent correction** Reproduce [the quantity draft (AC-130)](read.md#personal-acceptance-scenarios). From three enter five, then refresh into two with an independent health change. Apply the health change. Taking two or retaining five for review writes nothing. Change two again elsewhere before submission. Require a fresh comparison.
- **AK08 · Lost reply** Lose confirmation when receiving a second identical sword. Restart and reconcile once with the save already applied and separately with the request never received. Both end with exactly two distinct swords. Reject a stale removal if its target is gone, even after another identical sword arrives.
- **AK09 · Access and input** On phone and desktop, exercise receipt and correction by touch and keyboard with visible focus in both languages. Reject a foreign entry as unavailable without exposing it. Disconnect during editing, verify read-only recovery, then change accounts. No former inventory, draft or pending action appears or applies.
- **AK10 · Separate stacks** Start with two named stacks of the same arrow type, twenty for practice and five for the hunt. Receive three into the second. Reopen to see twenty and eight with both names intact. Try to correct the second to a non-stackable type without resolving its count. Reject the change and retain both stacks.
- **AK11 · During play** Receive five rations from empty before play. During the evening give away two, verify three on both the sheet and the play screen, then finish the evening. Three remain. Separately lose the request before it reaches the server. If another evening starts before recovery, the old request cannot remove two there.

## Boundaries

[Character editing, rule selection, individual items and money](../../docs/features/a-character-management.md#feature-boundaries) own general entry (MIR-16), variant preferences (MIR-17), adding mechanics to one copy (MIR-103) and coin balances (MIR-104). [Session mode](../../docs/features/b-session-mode.md#online-play) owns correcting play actions (MIR-8), consumption (MIR-10) and using items (MIR-79). Identifying items against the compendium, [containers, storage, load](../domains/inventory.md#carrying-and-currency) and item history are later work. Recording a possession decides no set weight or carrying rule.
