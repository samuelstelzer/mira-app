---
id: ADR-0055
status: accepted
date: 2027-01-01
---

# Recovering a submitted first save

## Context

An interrupted [first save](0048-first-character.md) can have succeeded, failed or never reached Mira. Another device can create an identical character. A browser restart can remove both cookies while the original request is still unresolved.

## Decision

Keep one permanent receipt per owner and operation, including the canonical request fingerprint. Check it under the account lock before inspecting occupancy. Save the receipt in the same transaction as the character. For a rule rejection, roll back the context and character to a savepoint and commit only the rejection. Record competing creations as conflicts. Preserve the receipt after removal of the target and require current ownership before returning its reference. [Migration 0012](../../backend/infrastructure/database/migrations/0012_creation_receipts.sql) imports prior successful submissions. Reconciliation itself writes no rows.

Before sending, seal the submitted request with the [protected input mechanism](0054-damage-draft.md) in the [personal namespace](0043-sign-out.md). Derive a separate `HMAC-SHA-256` key from the browser binding digest, a versioned creation label and the account UUID. Return keys only in non-cacheable authenticated session headers. Keep them out of credentials, stored data, query results and logs.

A [verified timeout return](0047-session-return.md) retains the binding. When either cookie is missing, keep only the sealed submission while its preceding sign-in record still exists and has not been revoked. Require fresh authentication. For a new binding, check the previous sign-out reference against the same account before releasing the previous key to re-encrypt the request. This continuation grants no access to the previous session, destination or unfinished drafts. Account switches, revocation and confirmed sign-out clear the pending work. A sign-out lock takes precedence over any retry.

## Consequences

Serialize submissions and recovery across tabs. Verify the session, refresh the account and [check the original operation](../../specs/features/character-editing.md#first-save-api). Only a live reservation, a fresh empty account and confirmed absence permit an automatic retry. A direct link keeps its requested target. If a submission conflicts with that sheet, offer the rejected input for explicit review in this tab. A failed check leaves the outcome visibly unresolved. The browser needs connectivity and its local record. Clearing site data loses the local retry. Session retention must account for unresolved submissions before deleting old session rows.
