---
id: ADR-0056
status: accepted
date: 2027-01-01
---

# Correcting a saved character

## Context

An owner can edit the same sheet on two devices. A renamed character, a lost response and a session change must not redirect or duplicate an edit. A partial sheet has no implied levels or increases.

## Decision

Bind each correction to the session, opaque character reference, operation UUID and an opaque digest of the [snapshot](0033-snapshot.md), character revision and rule context identity and revision. Keep edits separate from the last read. Seal draft and operation in their own [browser storage](0054-damage-draft.md) namespace. Unsent edits and explicit rejections stay with their tab. Persist the decision until the user edits or discards the input. Before dispatch, seal the operation together with its target using the [same-account submission key](0055-creation-recovery.md). After a restart a tab can claim a submitted operation under the session lock only when the original tab has released its lock. Keep other tab data separate. Apply the same predecessor, revocation and sign-out checks as for a pending creation. Check the same operation again only after a successful authorised refresh.

In a serializable transaction lock the account, session and owned target. Check the stored fingerprint and result before considering a write. Only a new operation with a matching basis can change the selected inputs. Reuse snapshot validation inside a savepoint. Roll back invalid data while recording a rejection. Store the result and successful edit atomically. [Migration 0013](../../backend/infrastructure/database/migrations/0013_correction_receipts.sql) advances the revision on actual document changes. [Migration 0032](../../backend/infrastructure/database/migrations/0032_character_write_guard.sql) revokes document updates and receipt inserts. Lock the owned character through a fixed-search-path function. Pass only the selected inputs and the original request to the correction function. It compares revision and receipt identity, restricts the patch for each operation and records the outcome with the write. A missing current or temporary HP value can be supplied once through a separate database operation. The correction API does not expose a change to known HP.

## Consequences

The [correction API](../../specs/features/character-editing.md#correction-api) returns no derived fields. Read the current sheet after confirmation. A changed basis can conservatively block an independent edit. Keep the draft available for comparison. For a score conflict, show the original, saved and entered values alongside the latest languages. Reviewing retains only the changed fields over the new basis. This local choice never sends a request. After a recorded conflict, explicit reapplication uses a new operation with that reviewed basis. Missing or foreign targets share one response. Clearing site data removes local recovery information.
