# K · Accounts and access

[MIR-K](../epics.md#k--accounts-and-access) covers personal access and data across Mira. The [agreed concept](../concepts/accounts-and-access.md) follows one player from registration to using a shared device. Five features target 1.0.0. Four remain in the backlog.

## First release

| Feature                                                          | Goal                                    | Outcome                                                                                                                |
| ---------------------------------------------------------------- | --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| [MIR-136](../../planning/Features/MIR-136-email-registration.md) | Register with an approved email address | Complete registration through a link sent to an allowlisted address. Set a password and display name.                  |
| [MIR-137](../../planning/Features/MIR-137-personal-access.md)    | Sign in and access my own characters    | Open my own sheet or start with an empty account. Resume after expiry and sign out safely on a shared browser.         |
| [MIR-138](../../planning/Features/MIR-138-account-profile.md)    | Edit my account profile                 | Change my display name and select player, DM or both without changing permissions.                                     |
| [MIR-139](../../planning/Features/MIR-139-change-password.md)    | Change my password                      | Use my current password to replace it and end my other sign-in sessions.                                               |
| [MIR-140](../../planning/Features/MIR-140-account-suspension.md) | Suspend and restore account access      | As operator, revoke all sessions and prevent sign-in until I lift the suspension. Preserve the account and characters. |

Start with registration and personal access together so a new player can reach a private account. Registration owns the initial identity and mailbox check. Personal access covers sign-in, session continuity, ownership checks and sign-out. [Character loading (MIR-6)](a-character-management.md#read-only-sheet) owns opening and refreshing the authorised sheet. [Character editing (MIR-16)](a-character-management.md#first-release--getting-a-character-ready) owns entering the first character.

Profile editing, password changes and suspension can be assessed separately once personal access works. All five features follow [REQ-001](../product.md#player-management) and [AC-005](../product.md#synthetic-acceptance-scenarios). Never defer account isolation to a later feature.

## Later access features

| Feature                                                               | Goal                                 | Outcome                                                                                                        |
| --------------------------------------------------------------------- | ------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| [MIR-141](../../planning/Features/MIR-141-password-reset.md)          | Reset a forgotten password           | Regain access when I no longer know my password. High priority after 1.0.0.                                    |
| [MIR-142](../../planning/Features/MIR-142-platform-administration.md) | Manage platform access               | As a platform administrator, invite users and manage access independently of running a campaign.               |
| [MIR-143](../../planning/Features/MIR-143-external-sign-in.md)        | Sign in through an external provider | Use an external identity provider such as Discord to sign in. Provider choice and account linking remain open. |

Two-factor authentication is outside 1.0.0 and has no agreed release target.

## Personal data recovery

[MIR-111](../../planning/Features/MIR-111-personal-data-recovery.md) · After 1.0.0, keep a backup of my personal data across characters, notes and preferences and recover them together. [MIR-26](a-character-management.md#backup-and-recovery-after-100) covers one character. How to handle references to campaign material remains open. Recovery respects the existing [access boundaries](../product.md#beyond-the-mvp).
