# B · Session mode

[Epic B](../epics.md#b--session-mode) follows a player through an evening. The [concept](../concepts/session-mode.md) describes the experience and open questions.

| Feature  | Player outcome                                                    | Source                                                                               |
| -------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| **F001** | Record damage and healing and see how many hit points remain.     | REQ-006, AC-006                                                                      |
| **F002** | Track active conditions and look up what they mean.               | REQ-008, [combat focus](../concepts/session-mode.md#finding-what-matters-on-a-phone) |
| **F007** | Start a personal session and resume it after a break.             | [Starting an evening](../concepts/session-mode.md#starting-an-evening)               |
| **F008** | Correct a mistaken action during play.                            | [Player control](../concepts/session-mode.md#keeping-the-player-in-control)          |
| **F009** | Spend spell slots and class resources and recover them on a rest. | REQ-006, [resources](../../specs/domains/resources.md)                               |
| **F010** | Use an item and see the remaining quantity.                       | REQ-005, AC-001                                                                      |
| **F011** | Keep playing offline and reconcile changes on reconnect.          | REQ-008, AC-002, AC-003                                                              |

## Shared outcomes

F002 tracks conditions on my character and explains them in play. I can also [look up a rule](d-compendium-usage.md) without an active condition (F053) or compare its German and English names (F054). The [character sheet](a-character-management.md#shared-outcomes-and-limits) and session mode share the same character.
