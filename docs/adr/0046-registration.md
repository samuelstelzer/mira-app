---
id: ADR-0046
status: accepted
date: 2026-12-29
---

# Account creation before session start

## Context

[Registration](../../specs/features/email-registration.md#complete-registration) must survive a failed session start, competing submissions and an approval change after [preview](0044-preview.md).

## Decision

Require explicit completion with the preview cookie and matching reference. Resolve the scoped digest to find the address. Lock that address and the browser in [sign-in order](0041-sign-in.md), then repeat the eligibility and session reads in the transaction. Apply the input policy and recheck expiry after password hashing. Insert the account and its profile, including the mailbox verification time, and consume all outstanding links for the address in one commit.

Migration `0009` extends the runtime rights in ADR-0041, [ADR-0042](0042-registration.md) and ADR-0044. Grant inserts only on the account ID, email and password hash and the profile's account ID, name and verification time. Allow updates only to the consumption timestamp on links. Preserve existing synthetic accounts without inventing a verification history. Keep account updates, suspension and approval changes outside runtime privileges.

After commit, reuse the session transaction with a fresh secret. Match the new account ID, check suspension and refuse to replace any active browser session. A lost response requires a session check. Neither a session failure nor a retry can change the stored password.

## Consequences

The application enforces approval and single use. Protect the runtime credentials accordingly. The two transactions leave a window for another sign-in to win the browser. The new account remains available through password sign-in in that case.
