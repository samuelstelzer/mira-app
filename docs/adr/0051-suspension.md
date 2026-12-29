---
id: ADR-0051
status: accepted
date: 2026-12-29
---

# Versioned account suspension

## Context

An operator may lose confirmation of a suspension and retry after someone has restored access. Comparing only the current status would accept that old instruction. Registration approval controls admission of new users independently.

## Decision

Use the [operator command](../development/database.md#account-access) with the existing migrator login and explicit owner role, in a separate process. Keep status writes out of the HTTP server. Look up the unique registration mailbox and require its account UUID and inspected suspension version for a change. Migration `0011` starts the version at zero for existing and new accounts. Grant no runtime access to this column.

Take the [final sign-in lock](0047-session-return.md) before updating the account. Set an explicit status and increment its version together only when the expected version matches and the status changes. Verify revocation before commit. Serialize inspection on the same lock and use a separate read after an unconfirmed write. Report the observed status without attributing it to a particular attempt.

## Consequences

The operator needs a trusted shell and must verify the database and target. Use the command for both transitions to preserve version checks. Old sessions stay revoked across restoration. A password attempt rejected at the final check counts like an ordinary failed sign-in. Registration's separate session start still leaves a completed account intact. The [isolated browser tests](../../frontend/e2e/suspension.spec.ts) exercise both orders and failed transitions.
