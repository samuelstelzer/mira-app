# Specifications

These documents define intended behavior unless marked proposed or open. [Product](../docs/product.md) describes the wider scope. Use the [roadmap](../planning/Roadmap.md) for availability and delivery order, and the [decision index](../docs/adr/README.md) for rationale. Examples and acceptance cases describe expectations. They do not certify a successful run.

## Compendium authoring

The [editorial workflow (MIR-C)](../docs/features/c-compendium-authoring.md#sources-and-coverage) follows a synthetic spell from its source to the properties of a specific variant. Each outcome can be checked separately.

- [MIR-116 · Assess a source and check the permitted scope](features/source-assessment.md)
- [MIR-121 · Inventory a publication or bounded section](features/publication-inventory.md)
- [MIR-122 · Preserve and verify source wording in one language](features/source-texts.md)
- [MIR-124 · Identify a variant across languages, revisions and publications](features/concepts-and-variants.md)
- [MIR-126 · Trace a mention to a general or fixed target](features/rule-references.md)
- [MIR-127 · Verify a spell or equipment property with its qualifications](features/rule-properties.md)

## Player goals

The [character management specifications (MIR-A)](../docs/epics.md#a--character-management) describe reading and editing a character, managing possessions and changing equipment. [Accounts and access (MIR-K)](../docs/features/k-accounts-and-access.md#first-release) covers registration and personal access. The [session mode concept (MIR-B)](../docs/epics.md#b--session-mode) covers changes during play.

| Goal                                      | Specification                                                               |
| ----------------------------------------- | --------------------------------------------------------------------------- |
| MIR-3 · Understand and explore the sheet  | [Views, navigation and return paths](features/sheet.md)                     |
| MIR-4 · Trace bonuses and compare actions | [Training, grants and attacks](features/actions.md)                         |
| MIR-5 · Read personal details             | [Profile and linked notes](features/profile.md)                             |
| MIR-6 · Load, refresh and recover         | [Read contract](features/read.md) and [active OpenAPI](openapi.json)        |
| MIR-16 · Enter and edit my character      | [Manual entry, corrections and gains](features/character-editing.md)        |
| MIR-21 · Manage possessions               | [Individual copies, stacks and corrections](features/possessions.md)        |
| MIR-22 · Equip and attune items           | [Effects, slots and conflicts](features/equipment.md)                       |
| MIR-136 · Register by email               | [Mailbox verification and account creation](features/email-registration.md) |
| MIR-137 · Access my own characters        | [Sign-in, ownership and sign-out](features/personal-access.md)              |

For [Compendium usage (MIR-D)](../docs/epics.md#d--compendium-usage), [lookup from the sheet (MIR-90)](features/lookup-from-the-sheet.md) covers reading the applicable rule and returning to the character.

[Browsing by category (MIR-53)](features/browse-by-category.md) and [name search (MIR-92)](features/name-search.md) each let readers choose a published variant and return to the same list without a character or session.

## Domains

| Question                         | Owner                                                                                                       |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| What did the player choose?      | [Characters](domains/characters.md) and [stored decisions](domains/persistence.md)                          |
| Which definitions apply?         | [Compendium](domains/compendium.md), [rule context](domains/context.md) and [Homebrew](domains/homebrew.md) |
| Why does a value change?         | [Mechanics](domains/mechanics.md) and [inventory](domains/inventory.md)                                     |
| What could the character use?    | [Resources](domains/resources.md) and [spells](domains/spells.md)                                           |
| What is linked to the character? | [Notes](domains/notes.md) and [media](domains/media.md)                                                     |

Keep the first independently verifiable contract small. Add fields, mechanics and integration evidence with their first consumer. Inventory management, preparation, resource configuration, guided advancement and note editing have separate scopes. Their exact order is open.
