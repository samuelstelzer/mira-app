---
id: ADR-0048
status: accepted
date: 2026-12-29
---

# Read the signed-in account profile

## Context

[Registration](0046-registration.md) saves the display name and verification time. An [account profile](../glossary.md) belongs to one account even when it has no characters. Its two optional roles describe activities at the table. Neither grants access.

## Decision

Store the independent player and Dungeon Master selections as non-null booleans. Migration `0011` defaults each to false for existing and newly registered profiles. Grant the runtime column reads for the account ID, display name and both selections. Keep the verification time unreadable and the existing insert privileges unchanged.

Serve `GET /api/account-profile` on the personal server. Require the browser and session cookies and the original `X-Mira-Session` reference. Resolve the active account and its profile in one read-only snapshot. Refuse explicit account targets. Return only the name and selections with the remaining session lifetime. Reading the profile does not extend it.

## Consequences

Use the [shared session protection](0047-session-return.md). Discard the profile query when the view closes or is covered. Reopening requires a fresh read. A missing profile, including a synthetic account created before registration existed, cannot supply a default name or role selection.
