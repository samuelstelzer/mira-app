---
id: ADR-0043
status: accepted
date: 2026-12-28
---

# Browser sign-out across restarts

## Context

[Sign-out](../../specs/features/personal-access.md#sign-out) must survive loss of a response and a browser restart. A retry can carry a newer session cookie or no session cookie at all.

## Decision

Keep the [session cookie](0041-sign-in.md) transient. On successful sign-in persist the separate HttpOnly browser binding for 48 hours, beyond the maximum 24-hour session. Issue a sign-out identifier derived from the session digest with a distinct prefix. It grants no access. Require the original binding to end a live session. Enforce origin and custom headers. Never change cookies in the sign-out response.

Match both digests on update. Mark the session ended with PostgreSQL negative infinity in the last activity column. Exclude ended rows from session reads and replace them on fresh sign-in. This uses the existing column grants. If the binding is gone, only an absent or expired session can be confirmed.

Reserve space at `mira:sign-out` with a non-secret nonce before sign-in or displaying a confirmed session. Require the same nonce before sending credentials, including after any wait. On sign-out replace it with the shorter sign-out identifier before sending. Check this lock before session reads, sign-in and registration link requests and any future restoration or action retry. All tabs share it. Scope protected local records and Cache Storage names to `mira:personal:<signOutId>:`. Each tab must publish unfinished work there before it can be lost. Treat unknown records as work. Never store credentials, access tokens or plaintext personal input there. On confirmation remove that namespace before unlocking. Recreate the application and query cache on completion and recheck restored pages.

## Consequences

The [sign-out tests](../../frontend/e2e/sign-out.spec.ts) use opaque synthetic records. The [damage tests](../../frontend/e2e/damage.spec.ts) reuse a persistent browser profile with a [protected draft](0054-damage-draft.md) through reload, restart and expiry. The test supplies only the built public files while disconnected. The lock persists independently of the app shell. A fully disconnected browser needs connectivity to load the site again. No offline sheet or action replay is provided. Looking up the derived identifier scans session rows. Revisit indexing with session retention before scaling beyond the private group.

Before locking, compare the sign-out reference with the browser's current verified session. A tab still showing an older session must recheck access instead of ending the replacement session or discarding its drafts. Cancelling the warning in an uninterrupted session keeps the active editor usable during an outage. When moving a warning flag to a verified successor, reuse the space reserved for the previous flag.
