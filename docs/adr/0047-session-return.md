---
id: ADR-0047
status: accepted
date: 2026-12-29
---

# Returning to a protected sheet

## Context

An expired [sign-in session](0041-sign-in.md) can have a specific sheet open in each tab. A new sign-in must never inherit another account's destination. Suspension can begin and end while every device is asleep.

## Decision

Record [deliberate activity](../../specs/features/personal-access.md#implemented-session-api) separately from reads. Lock the original session row, check both deadlines before accepting the event and check ownership for a sheet interaction. Only the server sets the activity time. Share the confirmed deadline with tabs of that session. Never replay a missed event.

Migration `0010` grants the runtime column reads and updates for `return_from`. On replacement record only the preceding non-authorizing sign-out reference when the account matches and the session ended by timeout or [verified browser restart](0052-counts.md). Explicitly ended sessions use [negative infinity](0043-sign-out.md). An account suspension trigger ends every session for that account in the same transaction. Serialize suspension with the final sign-in check using the account UUID and advisory lock seed 1. End outstanding sessions of already suspended accounts during migration.

## Consequences

Keep the destination in tab memory only. Use `mira:access` for the last verified session reference so another tab can clear its storage before displaying a replacement. A matching predecessor permits requesting the same destination again. Only a fresh [owner-bound snapshot](0045-ownership.md) permits displaying it. Drop the old query on cover or departure. While covered, detach the sheet from the document. Retain the view and comparison values only within the same session and destination. Destroy them on expiry, revocation, sign-out or a change of destination. Sign-out takes precedence.

Keep the [first character draft](../../specs/features/character-editing.md#from-an-empty-account-to-the-sheet) in the tab's memory outside the rendered view. Remove its inputs from the document while protected. Require both a verified session continuation and a fresh account response before restoring it. Only a confirmed empty account permits saving. Preserve the competing draft for review if the account is now occupied. Share only a per-tab flag for the [sign-out warning](0043-sign-out.md) and move these flags to the verified successor before clearing the old namespace. Reloading or closing the tab discards its draft. [Submitted requests](0048-first-character.md) have a separate lifetime.
