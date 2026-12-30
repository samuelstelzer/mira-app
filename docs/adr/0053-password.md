---
id: ADR-0053
status: accepted
date: 2026-12-30
---

# Password changes and peer revocation

## Context

A signed-in player can change a known password. A concurrent [sign-in](0041-sign-in.md) might still be using the previous password. The current session must keep its original [deadlines](0047-session-return.md).

## Decision

Extend the [registration privileges](0046-registration.md) by column-level UPDATE on `password_hash` only. The grant in `0016_password_grant` needs no table change. The runtime remains trusted to enforce the password proof and revocation as a single transaction. It cannot change the mailbox or suspension flag.

Derive the account from both cookies and require the original tab reference. Share the sign-in lock order, failure counters and password verification. Check the [registration policy](0044-preview.md) only after proof. Hash the replacement with a fresh salt. After that work, lock the active account row with the verified hash, take the account advisory lock used by suspension, then lock and recheck the initiating session. Replace the hash and explicitly end all peer sessions, including expired ones. Recheck the deadline after waiting on peer rows. Roll back on failure. A competing old-password sign-in either precedes revocation or verifies against the replacement. The separate session start after registration must still see the freshly inserted hash to sign the browser in.

## Consequences

The [HTTP contract](../../specs/openapi.json) accepts only same-origin `POST /api/password` with both cookies, `X-Mira-Request: change-password`, `X-Mira-Session` and JSON fields `currentPassword` and `newPassword`. Only a 200 response with `kind: changed` confirms success. A 200 field rejection or a confirmed rollback (500 with `kind: failed`) leaves credentials unchanged. A 429 supplies the remaining pause. Protect the session on 401. Treat an unrecognized or missing result, including a failure to acknowledge commit, as uncertain. Never repeat the submission automatically. Checking the session alone cannot settle the outcome.

The first entry point is the empty account. Entry from the sheet, pending edits and the joint operator scenario remain separate.
