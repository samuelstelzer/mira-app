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

Before showing the form, register a separate warning marker per tab in the [sign-out namespace](0043-sign-out.md). Canceling sign-out keeps the form mounted. Closing it clears the inputs and removes its marker. Before sending, add a separate marker for the unconfirmed attempt. Both markers contain only a constant flag under a random key. Neither contains credentials or a replayable request. A confirmed rejection removes only its own attempt. A confirmed change also supersedes earlier uncertainty. Session cleanup clears the namespace.

After a lost reply check access again. Keep the warning on reload in the same verified session. Refresh it when another tab removes an attempt marker. Explain how to sign in independently with the proposed password. A session check, a technical failure or a pause cannot resolve the outcome. Reconnection and reload never repeat the write.

Discard an open sign-out confirmation when the session changes. Check the shared session reference again before setting the browser lock. A stale confirmation must never lock a replacement session.

The first entry point is the empty account. Entry from the sheet, pending edits and the joint operator scenario remain separate.
