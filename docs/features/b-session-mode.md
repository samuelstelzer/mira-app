# B · Session mode

[Epic B](../epics.md#b--session-mode) follows a player through an evening. The [concept](../concepts/session-mode.md) describes the experience and open questions.

## Online play

I can play a personal session without a campaign, a DM or other Mira users. F001, F002 and F007–F010 work independently of F011 and [live play](../epics.md#g--running-a-session). [Mira 1.0.0](../development/releases.md#accepting-100) requires internet access to record changes, correct mistakes and resume play.

If the connection drops, [F006](a-character-management.md#read-only-sheet) keeps the open sheet readable. I can see the interruption and whether a change was saved, failed or remains unconfirmed. If the reply to a potion use is lost, I can retry that same use when connected without losing another potion. Recording a new use while disconnected belongs to F011. [Online reliability](../product.md#connectivity) also protects against silent overwrites between connected devices (AC-003).

| Feature  | Player outcome                                                    | Source                                                                               |
| -------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| **F001** | Record damage and healing and see how many hit points remain.     | REQ-006, AC-006                                                                      |
| **F002** | Track active conditions and look up what they mean.               | REQ-008, [combat focus](../concepts/session-mode.md#finding-what-matters-on-a-phone) |
| **F007** | Start a personal session and resume it after a break.             | [Starting an evening](../concepts/session-mode.md#starting-an-evening)               |
| **F008** | Correct a mistaken action during play.                            | [Player control](../concepts/session-mode.md#keeping-the-player-in-control)          |
| **F009** | Spend spell slots and class resources and recover them on a rest. | REQ-006, [resources](../../specs/domains/resources.md)                               |
| **F010** | Use an item and see the remaining quantity.                       | REQ-005, AC-001                                                                      |

## Proposed feature boundaries

These proposals describe useful outcomes for a first version of each feature. They imply no delivery order or inclusion in 1.0.0. Personal play works online independently of later offline support.

### Spending resources and resting

The proposed split keeps F009 for spending spell slots. Together with F057 and F058 it covers the full resource journey described under F009 above and in [character preparation](a-character-management.md#first-release--preparing-for-play-and-keeping-a-record). Preparing spells (F023) and configuring personal resources (F024) remain in Epic A.

| Feature  | Name         | Player outcome and boundary                                                                                        |
| -------- | ------------ | ------------------------------------------------------------------------------------------------------------------ |
| **F057** | Limited uses | Spend hit dice, class resources and limited ability uses and see what remains, even after playing a turn on paper. |
| **F058** | Rest         | Preview and take a short or long rest across F001, F009 and F057. Ending a session never counts as a rest.         |

### Following an evening

[Starting and ending a session](../concepts/session-mode.md#starting-an-evening) with F007 includes pausing and resuming the same character. A change takes effect immediately. F008 undoes an individual mistake.

| Feature  | Name           | Player outcome and boundary                                                                                                                                              |
| -------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **F059** | Session reset  | After 1.0.0, undo the evening’s gameplay changes while keeping unrelated corrections, profile edits and preferences.                                                     |
| **F060** | Past sessions  | Record an evening played on paper or correct a finished session.                                                                                                         |
| **F061** | Action history | Review actions and their consequences during one evening. [F025](a-character-management.md#after-100--editing-and-progression) follows the same changes across evenings. |
| **F062** | Quick notes    | After 1.0.0, capture a clue without losing my place in play. Find it as a [private note (F020)](standalone.md#personal-notes) with this character and session.           |
| **F063** | Personal recap | Revisit changes and notes from one evening together before the next game. Gaps in the record can remain.                                                                 |

### Playing from a phone

The [mobile experience](../concepts/session-mode.md#finding-what-matters-on-a-phone) should work without personal setup.

| Feature  | Name                | Player outcome and boundary                                                                                                                                  |
| -------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **F064** | Play overview       | See key values, resources, conditions and save status and reach frequent actions for this character.                                                         |
| **F065** | Session preferences | Choose favourites and reorder or hide content per character independently of [full sheet preferences (F050)](a-character-management.md#optional-extensions). |
| **F066** | Situations          | Switch focus myself between general play, combat, exploration including travel, and social interaction. Keep key values and favourites available.            |
| **F067** | Act from details    | Follow an effect to its source, use an available spell or item there and return to the same point in play.                                                   |
| **F068** | Reminders           | Notice critical changes, expiring effects and required decisions. Opt into prompts for reactions and unused opportunities.                                   |

### Managing consequences

F001 includes temporary hit points and the Bloodied indicator. [Player control](../concepts/session-mode.md#keeping-the-player-in-control) applies throughout. Mira applies known consequences, asks about choices and allows corrections. Automation can expand without making a complete rules check necessary for every action.

| Feature  | Name            | Player outcome and boundary                                                                                                                                                                      |
| -------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **F069** | Death saves     | Follow successes and failures at zero hit points alongside F001.                                                                                                                                 |
| **F070** | Ongoing effects | Track the source, remaining duration and impact of an effect and use actions it makes available. F002 covers conditions.                                                                         |
| **F071** | Concentration   | Know what I am concentrating on, recognise when a check is due and end concentration.                                                                                                            |
| **F072** | One-off rulings | Waive a cost or apply a temporary bonus for this situation. Lasting [personal rule settings (F102)](a-character-management.md#first-release--getting-a-character-ready) stay with the character. |
| **F073** | Personal time   | Advance rounds or elapsed game time for my own effects without a shared encounter. How time advances outside combat remains open.                                                                |

### Playing a turn

I can [play the turn at the table](../concepts/session-mode.md#playing-a-turn) and record it afterwards without entering rolls or choosing targets. Guidance, digital dice and target selection are independent choices.

| Feature  | Name                   | Player outcome and boundary                                                                                                                                      |
| -------- | ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **F074** | General actions        | Use a standard action such as Dodge or describe an improvised action. How far to check legality remains open.                                                    |
| **F075** | Attacks                | Resolve weapon, unarmed and natural attacks, including distinct hits in a sequence. [F004](a-character-management.md#read-only-sheet) explains the alternatives. |
| **F076** | Casting                | Cast a spell at a chosen level, account for its cost once and track applicable effects with F070 and F071. A spell attack is part of the cast.                   |
| **F077** | Abilities              | Use a class, species, feat or custom ability and account for its costs and effects.                                                                              |
| **F078** | Checks and saves       | Find the applicable modifiers for an ability, skill or tool check or a saving throw. Death saves stay with F069.                                                 |
| **F079** | Reusable items         | Activate an equipped item and track its charges while keeping the item. F010 covers consuming an item.                                                           |
| **F080** | Readied actions        | Remember a trigger and follow through on the prepared action or let it expire.                                                                                   |
| **F081** | Movement               | See available movement by mode and optionally track what remains during a turn.                                                                                  |
| **F082** | Action economy         | Follow available actions, bonus actions and reactions during play. The degree of automatic tracking and warnings remains open.                                   |
| **F083** | Guided resolution      | Enter physical rolls, include extra dice and bonuses and follow the result through hit and damage where applicable.                                              |
| **F084** | Optional digital rolls | Choose to roll digitally when useful. Consuming a potion never automatically rolls healing (AC-001).                                                             |
| **F085** | Targets                | Record different outcomes for one or more known or improvised targets without needing connected players.                                                         |

### Controlling forms and creatures

[Preparing companions and forms (F036 and F037)](a-character-management.md#long-term-vision--exploring-and-preparing) is distinct from [playing them](../concepts/session-mode.md#playing-more-than-one-form-or-creature).

| Feature  | Name                | Player outcome and boundary                                                                              |
| -------- | ------------------- | -------------------------------------------------------------------------------------------------------- |
| **F086** | Transformations     | Switch repeatedly between forms and return to my usual form while playing the same character.            |
| **F087** | Lasting companions  | Run a companion, familiar or mount with its own actions, health and resources.                           |
| **F088** | Temporary creatures | Control one or more summons and follow when their presence ends.                                         |
| **F089** | Multiple figures    | Switch between independent characters I control, including a delegated or shared figure when authorised. |

## Offline play after 1.0.0

**F011** Resume a loaded character offline, use the rules needed for play, record actions and reconcile pending changes on reconnect (REQ-008, AC-002, AC-003). This shares reconciliation with [F033](a-character-management.md#long-term-vision--exploring-and-preparing). Independent [offline rule lookup (F056)](d-compendium-usage.md#proposed-offline-lookup-after-100) and live group interactions are separate outcomes.

## Shared outcomes

F002 tracks conditions on my character and explains them in play. I can also [look up a rule](d-compendium-usage.md) without an active condition (F053) or compare its German and English names (F054). The [character sheet](a-character-management.md#shared-outcomes-and-limits) and session mode share the same character.

[Possessions and equipment (F021 and F022)](a-character-management.md#first-release--preparing-for-play-and-keeping-a-record) include unidentified items and equipment choices. F010 and F079 cover their use. [Selective recovery (F045)](a-character-management.md#long-term-vision--playing-together-and-looking-back) restores an earlier character choice. The group handles discrepancies in that rare case. Undoing a live action after someone else has acted on it remains [open](../concepts/session-mode.md#questions-that-remain-open).

### Proposed boundaries with shared play

[Epic G](../epics.md#g--running-a-session) covers joining and following a live encounter, including initiative, shared time and public states. F085 can describe healing another character without changing their record. Applying that healing to a connected character requires permission. [F041](h-campaign-management.md#sharing-character-information) controls visibility only. [Delegating control](../concepts/session-mode.md#questions-that-remain-open) remains open between live play and [campaign management](../epics.md#h--campaign-management).

A [shared chronicle](../epics.md#i--campaign-wiki-and-chronicle) and [optional AI assistance](../epics.md#ai-assistance) go beyond the personal recap. [Longer-term documentation ideas](../concepts/session-mode.md#remembering-the-evening), tactical advice and map-based targeting remain open.
