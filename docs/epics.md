# Epics and features

The [vision](vision.md) describes where Mira could go. This index groups player outcomes and assigns [stable IDs](conventions.md#product-ids). The [product requirements](product.md) define scope. The [roadmap](../ROADMAP.md) records delivery order and evidence.

## Character management

**Epic A** covers [bringing a character to the table](vision.md#bringing-a-character-to-the-table). The [character management concept](concepts/character-management.md) follows a player from a first draft or paper sheet to a personal chronicle. The [sheet specifications](../specs/README.md#player-goals) describe the read-only journeys.

| Feature  | Player outcome                                                      | Source                                               |
| -------- | ------------------------------------------------------------------- | ---------------------------------------------------- |
| **F003** | Explore the sheet and return from a detail without losing my place. | [Sheet navigation](../specs/features/sheet.md)       |
| **F004** | Trace a bonus and compare available actions.                        | [Training and actions](../specs/features/actions.md) |
| **F005** | Read my character’s profile and follow personal connections.        | [Profile](../specs/features/profile.md)              |
| **F006** | Open a character, refresh the sheet and recover from a failed load. | [Read contract](../specs/features/read.md)           |

## Session mode

**Epic B** covers [playing at the table](vision.md#exploring-session-play). The [session mode concept](concepts/session-mode.md) follows a player through an evening. These features identify outcomes for specification. Detailed rules and open choices stay with their sources.

| Feature  | Player outcome                                                    | Source                                                                            |
| -------- | ----------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| **F001** | Record damage and healing and see how many hit points remain.     | REQ-006, AC-006                                                                   |
| **F002** | Track active conditions and look up what they mean.               | REQ-008, [combat focus](concepts/session-mode.md#finding-what-matters-on-a-phone) |
| **F007** | Start a personal session and resume it after a break.             | [Starting an evening](concepts/session-mode.md#starting-an-evening)               |
| **F008** | Correct a mistaken action during play.                            | [Player control](concepts/session-mode.md#keeping-the-player-in-control)          |
| **F009** | Spend spell slots and class resources and recover them on a rest. | REQ-006, [resources](../specs/domains/resources.md)                               |
| **F010** | Use an item and see the remaining quantity.                       | REQ-005, AC-001                                                                   |
| **F011** | Keep playing offline and reconcile changes on reconnect.          | REQ-008, AC-002, AC-003                                                           |

The index covers the current sheet specifications and selected session outcomes. Other [ideas](vision.md#ideas-to-explore) can stay in the vision until their boundaries are clear.
