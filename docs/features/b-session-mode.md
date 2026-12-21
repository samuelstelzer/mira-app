# B · Session mode

[Epic B](../epics.md#b--session-mode) follows a player through an evening. The [concept](../concepts/session-mode.md) describes the experience and open questions.

## Online play

F001, F002 and F007–F010 can all be used independently of offline support. In [1.0.0](../development/releases.md#accepting-100), recording actions, correcting mistakes and resuming a session require connectivity. [Safe retries and concurrent edits](../product.md#connectivity) are part of online play (AC-003).

| Feature  | Player outcome                                                    | Source                                                                               |
| -------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| **F001** | Record damage and healing and see how many hit points remain.     | REQ-006, AC-006                                                                      |
| **F002** | Track active conditions and look up what they mean.               | REQ-008, [combat focus](../concepts/session-mode.md#finding-what-matters-on-a-phone) |
| **F007** | Start a personal session and resume it after a break.             | [Starting an evening](../concepts/session-mode.md#starting-an-evening)               |
| **F008** | Correct a mistaken action during play.                            | [Player control](../concepts/session-mode.md#keeping-the-player-in-control)          |
| **F009** | Spend spell slots and class resources and recover them on a rest. | REQ-006, [resources](../../specs/domains/resources.md)                               |
| **F010** | Use an item and see the remaining quantity.                       | REQ-005, AC-001                                                                      |

## Offline play after 1.0.0

**F011** Resume a loaded character offline, use the rules needed for play, record actions and reconcile pending changes on reconnect (REQ-008, AC-002, AC-003). This shares reconciliation with [F033](a-character-management.md#long-term-vision--exploring-and-preparing). Independent [offline rule lookup (F056)](d-compendium-usage.md#proposed-offline-lookup-after-100) and live group interactions are separate outcomes.

## Shared outcomes

F002 tracks conditions on my character and explains them in play. I can also [look up a rule](d-compendium-usage.md) without an active condition (F053) or compare its German and English names (F054). The [character sheet](a-character-management.md#shared-outcomes-and-limits) and session mode share the same character.
