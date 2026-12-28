---
owner: MIR-K
stage: agreed
---

# Accounts and access

The [first group](../vision.md#remembering-the-game-together) needs to prepare a character at home and open the same sheet at the table. [Accounts and access (MIR-K)](../epics.md#k--accounts-and-access) covers who can enter Mira and whose data they can use. The [feature overview](../features/k-accounts-and-access.md) separates the five outcomes for 1.0.0 from later work.

## Joining Mira

Sam wants to transfer a paper character. The operator adds Sam’s email address to the registration allowlist. Sam enters that address in Mira and receives a single-use link by email. If it expires, Sam can request a new one without contacting the operator. Mira checks that the address is still allowed when Sam follows the link. Sam sets a password and display name to finish registration (MIR-136).

Each address can have one account. Requesting another link cannot replace an existing password. Mira limits repeated requests and sign-in attempts. Its responses keep the allowlist and existing accounts private.

## Opening my own sheet

Sam signs in with email and password (MIR-137). The new account opens on a page offering to [enter a character](../features/a-character-management.md#first-release--getting-a-character-ready). Sam can leave that for later. Once Sam has entered Nera on the computer, signing in on the phone opens Nera directly. Neither a campaign nor a DM is required.

An account can own zero or more characters. Each character has exactly one owner. The first release supports using one character. [Choosing among several characters](../features/a-character-management.md#after-100--editing-and-progression) follows later. Mira checks ownership on the server for every read and change, even when someone already knows a character or note ID.

Sam plays Nera in one game and runs another. Sam can edit the account display name and select player, Dungeon Master (DM), or both (MIR-138). Both roles have identical access in 1.0.0. Choosing DM leaves Nera’s profile unchanged and grants no access to anyone else’s character, notes or account. Future [campaign permissions and sharing](../features/h-campaign-management.md) depend on the particular campaign.

## Leaving and returning

Sam can stay signed in on the computer and phone at the same time. A normal evening should fit within a sign-in session. Ending a [game session](session-mode.md#starting-an-evening) leaves Sam signed in. Signing out leaves the game state intact.

| Situation            | What Sam experiences                                                                                                                                                                                                   |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A · Shared tablet    | Mira warns Sam about unconfirmed changes and offers to cancel sign-out. Continuing ends this browser’s session and clears personal data across its tabs. Saved actions stand. The next person sees none of Sam’s data. |
| B · Sign-in expires  | Mira hides the sheet. After Sam signs back into the same account, Mira checks access, refreshes the sheet and restores the previous view and pending input. Signing into a different account clears Sam’s local data.  |
| C · Connection drops | The [open sheet stays readable](../product.md#connectivity) during a network interruption. Once Mira knows access has expired or been revoked, it hides the data and blocks further use.                               |

These boundaries apply to local drafts, notes, cached data and pending actions. An action must never be retried under another account. [Opening and refreshing a character (MIR-6)](../features/a-character-management.md#read-only-sheet) owns the sheet’s loading and recovery behaviour after access is established.

## Changing a password or suspending access

Sam can supply the current password to choose a new one (MIR-139). This ends all other sign-in sessions. A forgotten password cannot be reset in 1.0.0. [Password reset](../features/k-accounts-and-access.md#later-access-features) has high priority after the first release.

The allowlist controls new registrations. To block an existing account, the operator suspends it (MIR-140). All its sign-in sessions end and the account cannot sign in again while suspended. Lifting the suspension lets Sam sign in again with the same account and characters. Old sessions stay invalid. The operator handles these actions without an in-app administrator role or interface.

## Boundaries for specification

Use the [session decision](../adr/0014-sessions.md) and [account isolation scenario](../product.md#synthetic-acceptance-scenarios). Store accounts in the existing [application database](../adr/0028-storage.md), with password hashes and an [ownership relation outside character JSON](../../specs/domains/persistence.md). The server must derive access from the signed-in account.

Define link expiry and replacement, password rules, inactivity and maximum session duration, and behaviour when signing out during a network interruption in the respective specifications. Two-factor authentication is outside 1.0.0. [Recovering personal data](../features/k-accounts-and-access.md#personal-data-recovery) remains a separate backup question.
