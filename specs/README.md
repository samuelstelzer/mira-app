# Specifications

These documents define intended behavior unless marked proposed or open. [Product](../docs/product.md) describes the wider scope. Use the [roadmap](../planning/Roadmap.md) for availability and delivery order, and the [decision index](../docs/adr/README.md) for rationale. Examples and acceptance cases describe expectations. They do not certify a successful run.

## Player goals

These [MIR-A](../docs/epics.md#a--character-management) specifications describe the read-only sheet.

| Goal                                      | Specification                                                        |
| ----------------------------------------- | -------------------------------------------------------------------- |
| MIR-3 · Understand and explore the sheet  | [Views, navigation and return paths](features/sheet.md)              |
| MIR-4 · Trace bonuses and compare actions | [Training, grants and attacks](features/actions.md)                  |
| MIR-5 · Read personal details             | [Profile and linked notes](features/profile.md)                      |
| MIR-6 · Load, refresh and recover         | [Read contract](features/read.md) and [active OpenAPI](openapi.json) |

For [session mode (MIR-B)](../docs/epics.md#b--session-mode), see [personal sessions (MIR-7)](features/personal-session.md), [spell slots (MIR-9)](features/spell-slots.md), [limited uses (MIR-57)](features/limited-uses.md) and [short and long rests (MIR-58)](features/rest.md).

## Domains

| Question                         | Owner                                                                                                       |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| What did the player choose?      | [Characters](domains/characters.md) and [stored decisions](domains/persistence.md)                          |
| Which definitions apply?         | [Compendium](domains/compendium.md), [rule context](domains/context.md) and [Homebrew](domains/homebrew.md) |
| Why does a value change?         | [Mechanics](domains/mechanics.md) and [inventory](domains/inventory.md)                                     |
| What could the character use?    | [Resources](domains/resources.md) and [spells](domains/spells.md)                                           |
| What is linked to the character? | [Notes](domains/notes.md) and [media](domains/media.md)                                                     |

Keep the first independently verifiable contract small. Add fields, mechanics and integration evidence with their first consumer. Future editing, inventory management, preparation, resource configuration, advancement and note editing are separate proposals. Their exact order is open.
