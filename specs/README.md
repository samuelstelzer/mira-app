# Specifications

These documents define intended behavior unless marked proposed or open. [Product](../docs/product.md) describes the wider scope. Use the [roadmap](../planning/Roadmap.md) for availability and delivery order, and the [decision index](../docs/adr/README.md) for rationale. Examples and acceptance cases describe expectations. They do not certify a successful run.

## Player goals

These [MIR-A](../docs/epics.md#a--character-management) specifications describe the read-only sheet. The [MIR-B](../docs/epics.md#b--session-mode) concept covers changes during play.

| Goal                                      | Specification                                                        |
| ----------------------------------------- | -------------------------------------------------------------------- |
| MIR-3 · Understand and explore the sheet  | [Views, navigation and return paths](features/sheet.md)              |
| MIR-4 · Trace bonuses and compare actions | [Training, grants and attacks](features/actions.md)                  |
| MIR-5 · Read personal details             | [Profile and linked notes](features/profile.md)                      |
| MIR-6 · Load, refresh and recover         | [Read contract](features/read.md) and [active OpenAPI](openapi.json) |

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

Keep the first independently verifiable contract small. Add fields, mechanics and integration evidence with their first consumer. Future editing, inventory management, preparation, resource configuration, advancement and note editing are separate proposals. Their exact order is open.
