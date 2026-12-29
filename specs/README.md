# Specifications

These documents define intended behavior unless marked proposed or open. [Product](../docs/product.md) describes the wider scope. Use the [roadmap](../planning/Roadmap.md) for availability and delivery order, and the [decision index](../docs/adr/README.md) for rationale. Examples and acceptance cases describe expectations. They do not certify a successful run.

## Player goals

The [character management specifications (MIR-A)](../docs/epics.md#a--character-management) describe the read-only sheet. [Accounts and access (MIR-K)](../docs/features/k-accounts-and-access.md#first-release) covers registration, personal access, account profiles, password changes and account suspension. The [session mode concept (MIR-B)](../docs/epics.md#b--session-mode) covers changes during play.

| Goal                                      | Specification                                                               |
| ----------------------------------------- | --------------------------------------------------------------------------- |
| MIR-3 · Understand and explore the sheet  | [Views, navigation and return paths](features/sheet.md)                     |
| MIR-4 · Trace bonuses and compare actions | [Training, grants and attacks](features/actions.md)                         |
| MIR-5 · Read personal details             | [Profile and linked notes](features/profile.md)                             |
| MIR-6 · Load, refresh and recover         | [Read contract](features/read.md) and [active OpenAPI](openapi.json)        |
| MIR-136 · Register by email               | [Mailbox verification and account creation](features/email-registration.md) |
| MIR-137 · Access my own characters        | [Sign-in, ownership and sign-out](features/personal-access.md)              |
| MIR-138 · Edit my account profile         | [Display name and role selection](features/account-profile.md)              |
| MIR-139 · Change my password              | [Current password and other sessions](features/change-password.md)          |
| MIR-140 · Suspend and restore access      | [Operator actions and fresh sign-in](features/account-suspension.md)        |

## Domains

| Question                         | Owner                                                                                                       |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| What did the player choose?      | [Characters](domains/characters.md) and [stored decisions](domains/persistence.md)                          |
| Which definitions apply?         | [Compendium](domains/compendium.md), [rule context](domains/context.md) and [Homebrew](domains/homebrew.md) |
| Why does a value change?         | [Mechanics](domains/mechanics.md) and [inventory](domains/inventory.md)                                     |
| What could the character use?    | [Resources](domains/resources.md) and [spells](domains/spells.md)                                           |
| What is linked to the character? | [Notes](domains/notes.md) and [media](domains/media.md)                                                     |

Keep the first independently verifiable contract small. Add fields, mechanics and integration evidence with their first consumer. Future editing, inventory management, preparation, resource configuration, advancement and note editing are separate proposals. Their exact order is open.
