# D · Compendium usage

[Epic D](../epics.md#d--compendium-usage) helps players and DMs answer a rules question during preparation or play. For example, a player who knows a spell by its German name can find its English name and check which edition the group is reading.

## Proposed feature boundaries

| Feature  | Name            | Player outcome                                                                                                   | Source                                                                    |
| -------- | --------------- | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| **F053** | Rule lookup     | Find and read a rule such as a spell or condition without opening a character or starting a session.             | [Vision](../vision.md#remembering-the-game-together)                      |
| **F054** | Bilingual terms | See the German and English names for the same entry without switching the interface language.                    | REQ-010                                                                   |
| **F055** | Rule sources    | Identify the edition and publication behind a rule and follow the available citation to a page, section or link. | REQ-011, [citations](../../specs/domains/compendium.md#editorial-content) |

## Shared outcomes and limits

The [character sheet](a-character-management.md#read-only-sheet) explains how a rule affects my character (F004). [Session mode](b-session-mode.md) tracks which conditions are active (F002). Looking up another edition leaves my character’s rule choices (F017) unchanged.

[Compendium authoring](../epics.md#c--compendium-authoring) covers how editors prepare the rule collection. The [domain specification](../../specs/domains/compendium.md) defines how Mira stores and resolves entries. These proposals leave campaign lore, private DM knowledge and a [full wiki](../product.md#beyond-the-mvp) for separate consideration.
