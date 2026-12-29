---
id: ADR-0045
status: accepted
date: 2026-12-29
---

# Owner-bound character snapshots

## Context

The [personal entry rules](../../specs/features/personal-access.md#resolve-access) require one owner per character, allow multiple characters per owner and forbid any fallback on a denied link.

## Decision

Use a required foreign key from `app.characters.owner_id` to `app.accounts.id`. Grant the runtime column read access only. Resolve the [browser session](0041-sign-in.md), suspension, deadlines, ownership and any requested inventory parent in the [same snapshot](0033-snapshot.md). Require the original non-authorizing session reference alongside both cookies. A character reference is the lowercase hexadecimal `SHA-256` digest of `UTF-8` `character:` followed by the canonical character UUID. It identifies the same destination after a rename and grants no permission.

## Consequences

[Migration](../development/database.md#migrations) needs verified owner assignments. Bind each mounted query to a single session and destination, pin the resolved reference for later reads and remove the query on exit. Keep direct destinations in memory after removing the URL fragment. Reject late results and share expiry and denial across tabs. Test synthetic accounts through the same HTTP and browser path as the local application.
