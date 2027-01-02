# Open and refresh a character

[Opening my character (MIR-6)](../../planning/Features/MIR-6-open-and-refresh-a-character.md) connects [character management (MIR-A)](../../docs/concepts/character-management.md) to [online play](../../docs/features/b-session-mode.md#online-play). In 1.0.0 I can leave my phone, return to the same evening and tell which changes have been saved. The [feature overview](../../docs/features/a-character-management.md#read-only-sheet) sets the scope.

## Snapshot

**REQ-050** For personal entry, open the signed-in player's own character after the server verifies access. Read one [consistent snapshot](../../docs/adr/0033-snapshot.md) with the current game state, including known current HP, remaining uses, inventory and the applicable game session and its status. Keep the confirmed state distinct from drafts and unconfirmed changes. A rename preserves the target.

**Active read contract.** [Personal access](personal-access.md#resolve-access) determines which character may be opened. When the sheet mounts, request `GET /api/character` with the verified session reference and an optional direct target. The [OpenAPI document](../openapi.json) defines the active fields and types. Use the same [character reference](../../docs/adr/0045-ownership.md) even after a rename. Bind subsequent reads to that reference. Read character, inventory, context and required definitions in one read-only repeatable-read transaction. Keep the character UUID, database metadata and computed totals private. Return the optional [health inputs](../domains/persistence.md#character-document) with the same snapshot. Successful reads also return the [protected draft key](../../docs/adr/0054-damage-draft.md) in `X-Mira-Damage-Key`. Keep it out of the query cache and local storage. Add game state fields with their first consumer. Return only required definitions once. Use stable references unique within their target type.

Validate relational integrity, JSONB references and local identities during seed and read. Missing required definitions fail. Optional [provenance](../domains/compendium.md) and deleted [note targets](../domains/notes.md) have distinct fallback behavior. The frontend adapter validates nested mandatory inputs and maps them to independent types without invented defaults.

**AC-060** For the overview require `character`, `items` and `definitions`. Respect schema minima and safe integer bounds ±9,007,199,254,740,991. Check first and subsequent HP fields under RULE-082. A custom item definition uses a UUID without edition. A package definition uses entry ID and edition. Both support armor with optional bonus, a movement bonus or a Constitution bonus and an empty spell list. Reject conflicting armor under RULE-083.

Show saved current, maximum and temporary HP separately. Use the same [calculation](../domains/mechanics.md#health) for server validation and the sheet. Reject current HP above a known maximum. Temporary HP may exceed it. Keep initiative and unrelated values when HP are unknown. Show [Bloodied](../../docs/glossary.md#players-and-play) only for known current HP strictly below half the known maximum. The hint ignores temporary HP and has no mechanical effect.

For the [sheet spell list](lookup-from-the-sheet.md), a granting level may include `selections.spells`. Each selection has a stable camelCase `grantKey`, the exact `spellId` and a boolean `prepared` flag. The level supplies the class ID. Reject duplicate grant keys within a class across levels. Include the class name and one definition per selected spell with its edition, rank and localized names. A spell needs at least one name in German or English. Omit a missing translation from the sheet response. Multiple grants share that definition. Keep spell descriptions and publication data outside this list response.

For a [partial document](../domains/persistence.md#character-document) use `character.kind: "partial"`, name, known base scores, an empty inventory and the selected rule definitions. Show modifiers for known scores and initiative when the referenced ability is known. Missing mandatory fields in a complete document remain errors.

For [spell slots](../domains/resources.md#spell-slots), read each class or selected `selections.subclass` with its optional casting grant at `levelFrom`. Resolve its feature, edition, recovery and parameters in the selected context. Require the subclass parent to match the class and a contribution only for spellcasting. Use the rule set's `multiclassSpellSlots` reference for the shared table. A missing table leaves that capacity unknown. Keep independent pact slots visible.

Store only current counts in the character document's optional `slotBalances` array. Use one entry per rank for shared slots and include `pactSourceId` for each separate pact source. Require unique keys, ranks 1–9 and nonnegative whole amounts. Initialize known pools at capacity on creation. Read a saved zero as exhausted, a missing balance as unknown and omit ranks without capacity. Never persist derived maxima or refill on refresh.

As views expand, include creation rules, decisions and acquisitions, ordered level IDs, one copy per personal storage location, item names and direct locations, favorites, costs and shared pools, optional profile fields and structured notes. Use [record boundaries](../domains/persistence.md) and load [images](../domains/media.md) separately. Update OpenAPI and consumers together.

## Spending a slot

Before or during personal play, choose one granted rank in the shared or specific pact pool. Show the result before confirmation. An empty or unknown balance blocks only that choice. Never change preparation or select a substitute. Retain the draft under the authorized session and character on the device. Require confirmation even after re-entry.

Use the [play endpoint](../openapi.json) with the same cookies, origin, session, character and start headers as below. Set `X-Mira-Request` to `spend-slot`. Send JSON with a new UUID v4 `id`, `version`, `rank`, original `remaining` and only for pact magic its `pactSourceId`. During active play use `X-Mira-Slot-Version` as `version` and omit `activate`. Before play set `activate` to `start` and use `X-Mira-Start` as `version`. While paused set `activate` to `resume` and use the current `X-Mira-Transition` as `version`. Keep the original start header in all cases.

Show the evening number, requested start or resume and cost together. Discarding does nothing to the session or balance. Apply the transition and spend together or reject both. Save the starting values before the cost. Block other spends and session changes while a combined action is pending. Store the submitted inputs before sending. Show the expected balance as unconfirmed and block dependent actions. After confirmation refresh the sheet.

After an unknown outcome, authorize and refresh first. Send `check-slot` with the original inputs. Only 204 proves this action was saved. Only 202 permits automatic retry with those same inputs. A conflict stops replay. Show the changed balance and original intent, allow discard or a new preview on the original target. Follow the [receipt decision](../../docs/adr/0050-play.md#slot-spending). Clear local work on confirmed sign-out, account change or known denial.

## Spending points and uses

Read optional `counters` from the same authorized snapshot as levels and items. Identify a pool by `sourceId` and local `key`. For class points the source ID must be the full ID of a class in the level history. Display localized `source`, `name` and `description`, `unit` (`points` or `uses`), `maximum`, `minimum` (defaults to zero) and `recovery` (`long` or `shortOrLong`). Missing `remaining` means unknown. A link has a local `key`, translated `name`, fixed positive whole `cost` and optionally an owned `itemId`. Each link displays its pool's single current balance.

Use the [slot protocol](#spending-a-slot) with `spend-counter` and `check-counter` during active play. Send `id`, `version` from `X-Mira-Slot-Version`, `sourceId`, `key`, original `remaining` and positive whole `amount`. For a linked spend include `linkKey` and the exact fixed cost as the amount. Omit the link for a direct entry. Reject a missing balance, a different cost or an amount that would cross the minimum. Neither path invokes the ability or item, changes inventory or restores uses.

### Choosing a feat payment

In active play the [Star Step fixture](../../docs/development/database.md#feat-payment-fixture) grants an alternative through the named counter `example:feat:star-step:2024`, key `freeUse`, link `step`. Show the two outcomes before confirmation. Pay one linked use with `spend-counter` or one shared rank 1 slot with `spend-slot`. An unknown or depleted balance cannot pay. Never pick an alternative automatically. Recording the payment has no spell effect.

Group the two options in one browser draft for the grant. Keep direct slot controls separate from the feat confirmation. Bind every reference and retry to the same action ID and exact selected payment. Both payment types use the [same receipt](../../docs/adr/0050-play.md#slot-spending) per evening and action. After a conflict allow a new preview of that payment on the original evening, or discard the choice. Choosing a different option requires a fresh decision.

## Spending hit dice

Read optional `hitDice` entries with `classId`, `die` and nonnegative whole `remaining`. Require a unique class from the level history and its actual die size. Count levels per class to obtain the maximum. Display the optional `hitDiceRecovery` condition (`long` in the fixture). Show missing amounts and rules as unknown. Do not initialize existing characters on read.

During active play follow the [slot protocol](#spending-a-slot) with `spend-dice` and `check-dice`. Send `id`, `version` from `X-Mira-Slot-Version`, `classId`, `die`, original `remaining` and positive whole `amount`. Keep the amount editable until confirmation. A pause or a different interval invalidates the preview. Require a new preview and confirmation to spend in a later interval of the same evening. Never send a draft automatically. Do not include an activation, rank, roll or healing value.

## Starting personal play

A successful sheet response includes `X-Mira-Number` and `X-Mira-Start` for the [unassigned evening](../../docs/adr/0050-play.md). An active or paused evening also returns both `X-Mira-Started` and `X-Mira-Last-Activity` as UTC timestamps. The sheet overview with these details is the initial play overview. Keep an open spell detail in place on refresh.

Send `POST /api/play` without a body using both cookies, the configured `Origin`, `X-Mira-Request: start-play`, the verified `X-Mira-Session`, original `X-Mira-Character` and displayed `X-Mira-Start`. Only 204 confirms the operation. Refresh the authorized sheet to display it. Protect access on 401 or 404. Treat 400, 403 and 409 as rejections. A changed proposal requires fresh confirmation. On an uncertain outcome reconcile the original operation through the sheet before retrying.

### Pausing and resuming

For an open session read `X-Mira-Play-Status` (active or paused), `X-Mira-Play-Since` (UTC time of the last status change), `X-Mira-Played-Ms` (active time at the read) and `X-Mira-Transition` (next operation). A paused session opens the sheet with **Resume**. An active session shows the play overview with **Pause**. Display elapsed minutes from the confirmed duration while active. Refresh from the server on return. Passive reads, closing Mira, connectivity changes and sign-out never change play status.

Use the same POST and start reference with `X-Mira-Request` set to `pause-play` or `resume-play` and the original `X-Mira-Transition`. After losing a reply compare the submitted reference with `X-Mira-Last-Transition` (present after the first change). A match confirms the operation. Only retry if the original proposal is still current. Otherwise display the current state and require a new decision. Manual checks and retries never extend sign-in. If the operation is confirmed but the following read fails, name the saved action and hide the outdated timer until a fresh read succeeds.

## Finishing an empty evening

Preserve the unsent end locally across sheet navigation and a covered tab while the authorized target remains available. When reconciling a submitted end, include the original start reference in `X-Mira-Check-Finish` on the sheet GET. A matching `checkedFinish` identifies the recorded number, operation, transition and end even after a later start. Compare the exact reference and end. Keep conflicting proposals visible alongside the recorded end until the player accepts the saved record. Never apply the old request to a later evening.

Refresh the authorized sheet before offering the end. For open sessions `timeline.observedAt` supplies server time and `timeline.boundaries` lists alternating pause and resume instants in epoch milliseconds. Suggest the observation time while active or the open pause start while paused. Show the start, pauses and resulting duration. Accept an end from the last boundary (or start) through now inclusive. Cancel without a write.

Confirm with the same POST using `finish-play`, the original start and transition references and `X-Mira-End` in UTC with milliseconds. Only a finish accepts this header. Resolve uncertainty before offering a different action. Retry the identical submitted end only while its proposal still matches. After confirmation the sheet shows the next proposal and `finished` with the previous number, start operation, transition reference, start, end, boundaries and active duration. Historical documents stay on the server. Finishing neither advances game time nor changes the current sheet.

## Personal entry

[Accounts and access](../../docs/features/k-accounts-and-access.md) verifies the sign-in session, ownership and permission for the requested object. Apply [account isolation (AC-005)](../../docs/product.md#synthetic-acceptance-scenarios) before showing any personal data. On fresh entry, use the first applicable destination.

1. **E1 · Direct link** After sign-in open the authorised destination with current data, even during play. Leave the game session available. For a foreign or unknown target show the same unavailable result without details and offer account entry. Never redirect to another character.
2. **E2 · Account entry** Only a successful lookup confirming no characters shows the empty account. Offer [manual entry (MIR-16)](../../docs/features/a-character-management.md#first-release--getting-a-character-ready) and [browsing the compendium (MIR-53)](../../docs/features/d-compendium-usage.md). Allow leaving without creating anything. Personal play requires a saved character. If several characters make selection ambiguous, explain that selection is unavailable. Never guess.
3. **E3 · Open evening** For the one owned character, open an active game session in session mode. Return to a paused evening with its pause intact. Viewing or refreshing never starts, resumes or finishes play. [Personal sessions (MIR-7)](../../docs/features/b-session-mode.md#online-play) govern these transitions.
4. **E4 · Sheet** Otherwise open the [sheet overview](sheet.md#views), including after a finished evening. Any valid saved character can enter play without a completeness check. Show known values, identify gaps beside affected values and offer editing during play. Leave unknowns unset. Only actions needing missing inputs are unavailable.

## Request states

| Response                         | Meaning                                                                   |
| -------------------------------- | ------------------------------------------------------------------------- |
| 200                              | Validate the snapshot before showing it.                                  |
| 204                              | Confirm an empty account on ordinary entry only.                          |
| 401 with `session_changed`       | Hide personal data and stop reads for that session.                       |
| 404 with `character_missing`     | Clear the unavailable target. Offer return to the account.                |
| 409 with `selection_unavailable` | Explain that selection is unavailable.                                    |
| 503 with `source_unavailable`    | Distinguish source unavailability from a network failure.                 |
| 500 with `character_invalid`     | Report integrity failure for invalid data or unresolved required targets. |

**REQ-051** Fetch on opening or reopening, every return to the app or tab, every reconnection and each manual refresh or retry. Start immediately even after a recent failure. No minimum interval applies. A continuously visible sheet does not follow other devices live. Automatic reads and retries never extend sign-in.

- **L1 · First load** Show progress until the requested destination is ready. Without a valid snapshot, show a load error with retry on failure. Keep the destination for a successful retry. Never infer absence from a failed lookup.
- **L2 · Refresh** While access remains valid, keep the open sheet readable. Allow preparing input but wait for current data before enabling confirmation. Preserve the view, navigation stack, search, filters and drafts wherever their targets remain available. Refresh in place. Apply independent changes and flag conflicts. Ignore superseded results, including late failures. A read must never roll back a newer confirmation or silently replace a provisional value.
- **L3 · Failure** Distinguish `missing`, `network`, `unavailable`, `decode`, `contract` and `integrity`. Treat cancellation separately. On interruption or refresh failure, label the last valid snapshot with its time and show the problem. Keep it read-only until a successful refresh. Never fill gaps with invented values. A malformed response or missing required definition is a data error even if some fields are usable.
- **L4 · Recovery** Automatically retry transient load failures at increasing intervals. Manual retry remains available immediately. Explain failures unlikely to clear on retry and stop automatic attempts. On success open the intended view or restore the existing view and enable eligible changes. [Access restrictions](#loss-of-access) take precedence throughout.

On both the sheet and the play screen, provide a compact connection and save indicator. Its details show connectivity, last successful refresh, last confirmed save when known, outstanding changes and a manual refresh action. Make loading, saving, failure and uncertainty distinguishable. Bring problems to the player's attention without requiring them to open details. Briefly highlight only visible values that actually changed on refresh. Keep unchanged reads quiet.

**AC-061** A direct detail URL requires one character request. Moving from inventory to spells to a nested detail and back reuses the data. Calculate once on first success and once per changed calculation input. Switching details, language or theme reuses the result. A new preview rank runs only preview logic. Reopening must read current data. Verify the [application boundaries](../../docs/development/sheet.md).

## Changes during refresh

Apply [online saving and conflict protection](../../docs/product.md#connectivity) to every change. Check the original account, character, affected records, relevant revisions and, for play, the intended evening and its status before submission or retry. Recheck on the server when applying the operation.

- **C1 · Draft** Never submit unfinished input automatically. If its basis changes, show the original value, current value and input. Offer to take the current value or keep the input for review against the new state. Keeping it does not save it.
- **C2 · Saving** On submission show the expected effect immediately and mark it unconfirmed. During an otherwise current online session block only changes that depend on the unresolved result. On success use the confirmed result and remove the marker. On explicit rejection remove the provisional effect, show the latest confirmed state and reason, and retain the input for correction.
- **C3 · Unknown outcome** A missing reply leaves the effect unconfirmed. Preserve the original operation across restarts on that device. After verifying access and refreshing, automatically check its outcome, even after a long interruption. If saved, reconcile once with the latest state. Matching values alone cannot prove success. If still uncertain, keep the marker and retry the check. If the operation never took effect, was not rejected and remains permitted and conflict-free, automatically retry it with the same identity. Ensure at most one effect. Other devices see the confirmed state.
- **C4 · Conflict** Stop automatic replay on conflict or invalidation. Retain the current state and the player's intent. For a known unapplied action still possible on the original target, preview its new effect and offer explicit reapplication or discard. Revalidate that choice. Never silently merge, reopen a finished evening or redirect an action to a different evening. Explain when the action is no longer possible.

## Loss of access

- **P1 · Sign-in expired** Hide protected content across tabs, pause actions and protect the view, drafts and pending operations. Recheck a resumed tab before display if sign-in may have changed. After the same account signs back in, reauthorise and refresh before restoring the permitted view and reconciling changes. Keep content hidden if either check fails technically. On account change clear the previous account's local state across tabs before showing the new one.
- **P2 · Deliberate sign-out** Warn about unsent or unconfirmed work across tabs, including possible server success and loss of local retries. Cancel preserves the state. Confirmation locks the browser and stops action retries. Until sign-out is confirmed, keep the lock across restarts and retry only sign-out. Then clear personal state across tabs. Preserve saved effects and independent devices.
- **P3 · Missing or revoked** On confirmed disappearance remove the character's local data and return to account entry. On known revocation immediately hide and clear affected data, including drafts and pending actions, and stop access and retries. Respect the scope of the denial, whether one character or the entire sign-in session. Ignore late replies from a previous access context. Neither browser history nor reconnection may restore cleared data.

## Personal acceptance scenarios

Use synthetic accounts and characters. These cases supplement AC-060 and AC-061.

- **AC-124** Open an empty account, browse without creating anything, then return and choose manual entry. Repeat with an ambiguous account and a failed lookup. Neither offers creation as an empty account.
- **AC-125** Open an incomplete character with known initiative and unknown HP. Read initiative and start play. Damage entry explains the gap. Supply the required HP during play and verify damage becomes available. A missing mandatory definition instead produces an integrity failure.
- **AC-126** Open a shield link during active play, then enter normally. Expect the shield first and the current evening on ordinary entry. Repeat after pausing and finishing. The pause survives entry and a finished evening leads to the sheet. Foreign and unknown links disclose nothing and never open a substitute.
- **AC-127** Change armor class from 17 to 21 on a second device. Return to the first tab within one second of its last read. Show 17 during refresh, then briefly highlight 21. Reconnect immediately and verify another read with no highlight. On the sheet and in session mode inspect save details and refresh manually.
- **AC-128** Fail the initial detail load twice with a temporary outage. Observe increasing retry intervals, retry manually before the next attempt and reach the original detail on success. A malformed success response instead explains the data error without an automatic retry loop.
- **AC-129** In a detail opened from a filtered search, prepare input during refresh. Confirmation is disabled. Disconnect, read the timestamped sheet and retry. After recovery the detail, input and return to the filtered results still work. No new action was sent offline.
- **AC-130** Edit a quantity from three to five. Refresh to find two and an independent HP change. Show all three quantities, apply the HP change and try each draft choice. Neither choice writes without submission.
- **AC-131** In an active evening submit eight damage at 37 HP. Show 29 pending. Block further HP changes while allowing an independent spell slot use. Deliver an older read before confirmation and keep 29 pending. Confirm damage and deliver another stale result. Keep 29 confirmed. Repeat with a rejection and verify the current HP, reason and editable input.
- **AC-132** Lose the reply to using one of three potions. Restart on the same device and account. Exercise both an already saved operation and an unapplied safe retry. Each leaves two potions, including on another device. While the outcome is unknown, refresh cannot remove the marker or spend a second potion.
- **AC-133** Before eight damage takes effect, another device heals the character to 47 HP. Stop replay, show 47 and preview 39. Discard leaves 47. Explicit reapplication with unchanged inputs leaves 39. If another evening has started, neither the draft nor the pending action may change it.
- **AC-134** Expire sign-in with a draft open. A failed refresh after sign-in keeps it hidden. Successful recovery by the same account restores the view and draft without sending it. A different account, Back and delayed replies expose none of the old data.
- **AC-135** Sign out from a second tab during an unconfirmed save. Cancel once, then confirm and lose the sign-out reply. Both tabs stay locked through reload until confirmation. No action replays. A separate device retains any saved effect.
- **AC-136** Compare a network loss with confirmed removal and with revocation during pending work. Only the interruption keeps the sheet readable. Removal returns to entry. Revocation clears affected data immediately. Reconnect and deliver an old success. Neither restores the removed or denied sheet.

## Boundaries

[Navigation (MIR-3)](sheet.md) owns detail layouts and return paths. [Editing (MIR-16) and history (MIR-25)](../../docs/features/a-character-management.md) own field rules and historical review. [Session mode](../../docs/features/b-session-mode.md) owns action effects, undo of confirmed actions (MIR-8) and later offline play (MIR-11). Automatic replay covers submitted online operations only. Reopening offline and making new offline changes are outside 1.0.0.

Live updates across devices have low backlog priority. Restoring the last browsing context on fresh entry, adapting links to play and expanded status or change summaries are later extensions. Automatic conflict resolution, parallel dependent actions and transferring pending work across devices remain longer-term ideas. Device gestures and showing confirmed and provisional values side by side are optional.
