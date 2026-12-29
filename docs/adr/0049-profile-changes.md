---
id: ADR-0049
status: accepted
date: 2026-12-29
---

# Protect account profile changes

## Context

Two sessions can edit the same [account profile](0048-profile.md). Another account can take over a shared browser. A lost response can hide a committed change. Keep the saved profile, local input and original operation separate from character state.

## Decision

Use the [profile API](../../specs/openapi.json) with both cookies and the original session reference. Return an opaque account binding and a version covering the account, latest profile revision, name and selections. Check the original binding before returning any values. Require the configured origin, a custom request header and a fresh operation UUID for each intentional submission. Reuse the registration name policy. Require `X-Mira-Request: change-profile` and the complete edit. Accept only the display name, the two boolean selections `player` and `dungeonMaster`, the owner binding, version and operation. The selections describe play and never enter authorization checks.

Lock the active session and profile in that order. Read the latest revision after acquiring the profile lock and recheck the deadline. Reject stale versions with the saved profile. Migration `0012` grants the runtime updates to `display_name`. Migration `0013` adds only `player` and `dungeon_master` to those update privileges. Write all three values in one statement. In the same transaction append the account, next revision and unique operation to `app.profile_changes`. Grant column inserts and reads of the account and revision. Migration `0014` also grants the runtime read access to `operation` for receipt checks. A matching trimmed name and selection on a current base needs neither update nor receipt. Assume an unknown result if commit may have started.

Keep a separate encrypted record for each editing document under the [sign-out namespace](0043-sign-out.md). Publish an opaque warning marker before asynchronous encryption. Use AES-GCM with a fresh random IV on each write. Derive a separate key on the server from the persistent random browser binding and account ID with a dedicated prefix. Return it only on an authorized, uncached profile read. Never persist the key. Protect the operation before sending. A missing confirmation blocks resubmission, including after reopening the browser.

On a [verified return](0047-session-return.md) transfer only sealed profile work from the matching predecessor. When the transient cookie is missing, accept the previous sign-out reference with its matching persistent browser binding for password reauthentication only. The session check remains signed out. A successful password check creates a new session. Only a matching account can inherit the predecessor reference. Clear local work on revocation, different account or completed sign-out. Do not display input until a fresh profile read succeeds.

## Consequences

The key protects stored input from a later user without authorized profile access. It cannot protect a compromised running page. Recovery depends on browser storage and the original persistent browser binding. Only unconfirmed submissions need recovery across browser restarts. Keep a conflict or uncertain result visible without an automatic retry. Protect both fields together. Restore older name-only drafts with the freshly read selections and keep the original version for conflict detection. On conflict, keeping the displayed profile clears local work without a write. Revising preserves the draft fields and protects them with the displayed version. Only an explicit save starts a new operation and checks that version again. An unconfirmed operation must be checked first.

## Reconcile a save

Hold an exclusive browser lock for the operation while sending the first request and handling its result. Recover the encrypted record only after that lock has been released and the record is still pending. Another tab can still edit independently. A remounted editor in the original document must retry the read before reusing its occupied slot. This prevents a delayed first refusal from erasing evidence of a retry. Closing a tab releases its lock without deleting the pending record. Once the first attempt ends, concurrent retries remain subject to the same database version and unique operation constraints.

After a fresh authorized profile read, use the protected operation UUID in the optional `X-Mira-Operation` header on `GET /api/account-profile`. Return `X-Mira-Receipt` and the current profile from the same read-only snapshot. An `applied` receipt for this account confirms the original operation even when later edits changed either field. A foreign or unknown operation returns `missing`. A failed check leaves the original record sealed and available for another check.

With a missing receipt, a newer version requires conflict resolution. On an unchanged version, offer an explicit retry. Check again before sending the same operation, values and original version. If a concurrent writer wins, check the receipt again to distinguish a parallel retry from another edit. Never retry a draft or generate a new operation during reconciliation. Clear only the matching sealed record, including when a different tab or a restarted browser checks it.
