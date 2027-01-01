---
id: ADR-0048
status: accepted
date: 2026-12-29
---

# Atomic first character creation

## Context

[Manual entry](../../specs/features/character-editing.md) starts from a confirmed empty account. Independent drafts can use the same name. A lost reply can hide a committed save.

## Decision

Use an explicit [partial document](../../specs/domains/persistence.md#character-document) and the existing [owner boundary](0045-ownership.md). Serialize first writes on the account advisory lock shared with suspension. At read committed isolation, recheck and lock the original session after taking that lock. Inspect ownership in a new statement. Store the operation UUID and a digest of its canonical inputs on the character. A matching operation and digest on that owner return the same reference even after the initial write. Reject other attempts when the account is occupied. Multiple characters per account remain possible outside first entry.

Create the personal context, selected package, rule set and character in one transaction. Reuse snapshot validation and public Character Mechanics before commit. Grant the runtime column inserts for creation and reads of both operation fields. Keep updates, deletes, revision and timestamp writes unavailable.

## Consequences

The browser stores the submitted request under its personal session before sending. The [session return](0047-session-return.md) and sign-out cleanup cover it. Keep a lost reply unresolved across reloads. Ordinary reads alone cannot prove which operation succeeded. A separate recovery step must check the original identity before retrying. Unsubmitted drafts stay in memory.
