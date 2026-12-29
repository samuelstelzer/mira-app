---
id: ADR-0042
status: accepted
date: 2026-12-28
---

# Confidential registration requests

## Context

[Registration](../../specs/features/email-registration.md#request-a-link) must keep approval, account state and delivery private. Use the same mailbox comparison and runtime pool as [sign-in](0041-sign-in.md).

## Decision

Accept at most 30 syntactically valid requests per direct peer per rolling minute across addresses. Ignore forwarding headers. Keep only the source digest and recent times. Count independent of eligibility. Excess requests leave this window unchanged. Return the same acknowledgment without waiting for eligibility or delivery. Apply the [same-origin checks](0014-sessions.md) before admission.

Serialize approval changes and issue decisions under the same address lock as sign-in. Each grant after withdrawal creates a new approval ID. Keep the issue history across withdrawals for the rolling limits. Record a 256-bit random secret only as a digest scoped to the HTTPS origin, alongside the exact mailbox, approval ID and both timestamps. Commit before sending. Count failed delivery as an issue. Do not retry automatically. Redemption must match the current approval ID and address, check expiry and invalidate all links on completion.

Migration `0006` gives the runtime column-level reads on approvals, read and insert access to source buckets with updates only to request times, and insert access to issues with reads only on email and issue time. Keep approval changes in a separate migrator command. No account writes.

## Consequences

The [test mailbox](../development/start.md#registration-test-mail) is local only. Outstanding work drains during normal shutdown. A crash can lose delivery. Treat a missing message like a delivery failure. Apply the proxy and retention considerations of ADR-0041 before external use. Review mail transport and TLS separately before deployment.
