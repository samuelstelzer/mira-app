# B · Session mode

[MIR-B](../epics.md#b--session-mode) follows a player through an evening. The [concept](../concepts/session-mode.md) describes the experience and open questions.

## Online play

I can play a personal session without a campaign, a DM or other Mira users. MIR-1, MIR-2 and MIR-7–MIR-10 work independently of MIR-11 and [live play](../epics.md#g--running-a-session). [Mira 1.0.0](../development/releases.md#accepting-100) requires internet access to record changes, correct mistakes and resume play.

If the connection drops, [MIR-6](a-character-management.md#read-only-sheet) keeps the open sheet readable. I can see the interruption and whether a change was saved, failed or remains unconfirmed. If the reply to a potion use is lost, I can retry that same use when connected without losing another potion. Recording a new use while disconnected belongs to MIR-11. [Online reliability](../product.md#connectivity) also protects against silent overwrites between connected devices (AC-003).

| Feature                                                                                                | Player outcome                                                | Source                                                                               |
| ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| [MIR-1](../../planning/Features/MIR-1-record-damage-and-healing-and-see-how-many-hit-points-remain.md) | Record damage and healing and see how many hit points remain. | REQ-006, AC-006                                                                      |
| [MIR-2](../../planning/Features/MIR-2-track-active-conditions-and-look-up-what-they-mean.md)           | Track active conditions and look up what they mean.           | REQ-008, [combat focus](../concepts/session-mode.md#finding-what-matters-on-a-phone) |
| [MIR-7](../../planning/Features/MIR-7-start-a-personal-session-and-resume-it-after-a-break.md)         | Start a personal session and resume it after a break.         | [Starting an evening](../concepts/session-mode.md#starting-an-evening)               |
| [MIR-8](../../planning/Features/MIR-8-correct-a-mistaken-action-during-play.md)                        | Correct a mistaken action during play.                        | [Player control](../concepts/session-mode.md#keeping-the-player-in-control)          |
| [MIR-9](../../planning/Features/MIR-9-spell-slots.md)                                                  | Spend a spell slot and see how many remain at each level.     | REQ-006, [resources](../../specs/domains/resources.md)                               |
| [MIR-10](../../planning/Features/MIR-10-consume-items.md)                                              | Consume an item and see the remaining quantity.               | REQ-005, AC-001                                                                      |

## Feature boundaries

These boundaries describe what players can do independently. The [release criteria](../development/releases.md#accepting-100) determine what belongs in 1.0.0. All personal actions can work online without offline support or live sharing.

For the [first regular evening](../../planning/Roadmap.md#first-regular-evening), one player runs a [personal session (MIR-7)](../../specs/features/personal-session.md) on a phone and switches [focus manually (MIR-66)](../concepts/session-mode.md#finding-what-matters-on-a-phone). The player records damage and healing (MIR-1), spends spell slots (MIR-9), [consumes items (MIR-10)](../concepts/session-mode.md#playing-a-turn), tracks limited uses (MIR-57) and takes short and long rests (MIR-58). These actions can stand alone without resolving a whole turn.

The [play overview (MIR-64)](#playing-from-a-phone) provides the entry points, current values and save status needed for those actions. [Setting a current value (MIR-107)](a-character-management.md#first-release--preparing-for-play-and-keeping-a-record) also works outside a session. It records no gameplay event. Undoing a confirmed action (MIR-8) and [undoing a session finish](../../specs/features/personal-session.md#finishing-a-session) are separate outcomes.

### Spending resources and resting

[Character preparation](a-character-management.md#first-release--preparing-for-play-and-keeping-a-record) covers selecting spells (MIR-23) and configuring counters (MIR-24). During play I can spend a spell slot (MIR-9) or a limited use (MIR-57) without recording a whole turn. Taking a rest (MIR-58) brings the affected resources together.

| Feature                                                  | Name         | Player outcome and boundary                                                                                                                                                                                 |
| -------------------------------------------------------- | ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [MIR-57](../../planning/Features/MIR-57-limited-uses.md) | Limited uses | Spend hit dice, class resources and limited uses and see what remains, even after playing a turn on paper. Recover uses outside a rest when their trigger occurs, such as a wand regaining charges at dawn. |
| [MIR-58](../../planning/Features/MIR-58-rest.md)         | Rest         | Preview and take a short or long rest across MIR-1, MIR-9 and MIR-57. Ending a session never counts as a rest.                                                                                              |

### Following an evening

[Starting and ending a session](../concepts/session-mode.md#starting-an-evening) with MIR-7 includes pausing and resuming the player's session. Each [playable character](../../specs/features/personal-session.md#playable-characters-and-parallel-sessions) can be in at most one open session. [Gameplay actions require an active session](../../specs/features/personal-session.md#gameplay-and-corrections). A change takes effect immediately. MIR-8 undoes an individual mistake.

The [optional participant list](../../specs/features/personal-session.md#participants) in MIR-7 records who played and who ran that session, even when everyone else uses paper. It grants no access to another character.

In 1.0.0, [personal session series](../../specs/features/personal-session.md#personal-session-series-and-numbering) let players group and number evenings independently of the characters played. No campaign setup is required.

The [next start (MIR-7)](../../specs/features/personal-session.md#between-sessions) uses the current character and offers a comparison with that character's last finished session. Editing the sheet between evenings preserves the recorded end state.

[Finishing a session (MIR-7)](../../specs/features/personal-session.md#finishing-a-session) preserves the character as played. Undoing an accidental finish resumes the same evening when safe. Correcting a past action (MIR-60) and resetting the evening's gameplay changes (MIR-59) are separate.

[Session history and reset](../../specs/features/personal-session.md#gameplay-and-corrections) include advancement explicitly linked to the evening. Independent advancement, corrections and maintenance survive a reset.

| Feature                                                    | Name           | Player outcome and boundary                                                                                                                                                        |
| ---------------------------------------------------------- | -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [MIR-59](../../planning/Features/MIR-59-session-reset.md)  | Session reset  | After 1.0.0, undo the evening’s gameplay changes while keeping unrelated corrections, profile edits and preferences.                                                               |
| [MIR-60](../../planning/Features/MIR-60-past-sessions.md)  | Past sessions  | Record an evening played on paper or correct a finished session.                                                                                                                   |
| [MIR-61](../../planning/Features/MIR-61-action-history.md) | Action history | Review actions and their consequences during one evening. [MIR-25](a-character-management.md#after-100--editing-and-progression) follows the same changes across evenings.         |
| [MIR-62](../../planning/Features/MIR-62-quick-notes.md)    | Quick notes    | After 1.0.0, capture a clue without losing my place in play. Find it as a [private note (MIR-20)](standalone.md#personal-notes) with this character and session.                   |
| [MIR-63](../../planning/Features/MIR-63-personal-recap.md) | Personal recap | Review changes, notes and unfinished personal goals before the next game. Gaps can remain. Optional personal statistics are a longer-term extension based only on recorded events. |

### Playing from a phone

The [mobile experience](../concepts/session-mode.md#finding-what-matters-on-a-phone) should work without personal setup.

| Feature                                                         | Name                | Player outcome and boundary                                                                                                                                              |
| --------------------------------------------------------------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [MIR-64](../../planning/Features/MIR-64-play-overview.md)       | Play overview       | See key values, resources, conditions and save status and reach frequent actions. When I resume, find my [private session goals (MIR-20)](standalone.md#personal-notes). |
| [MIR-65](../../planning/Features/MIR-65-session-preferences.md) | Session preferences | Choose favourites and reorder or hide content per character independently of [full sheet preferences (MIR-50)](a-character-management.md#optional-extensions).           |
| [MIR-66](../../planning/Features/MIR-66-situations.md)          | Situations          | Switch focus myself between general play, combat, exploration including travel, and social interaction. Keep key values and favourites available.                        |
| [MIR-67](../../planning/Features/MIR-67-act-from-details.md)    | Act from details    | Follow an effect to its source, use an available spell or item there and return to the same point in play.                                                               |
| [MIR-68](../../planning/Features/MIR-68-reminders.md)           | Reminders           | Notice critical changes, expiring effects and required decisions. Opt into prompts for reactions and unused opportunities.                                               |

### Managing consequences

MIR-1 includes temporary hit points and the Bloodied indicator. [Player control](../concepts/session-mode.md#keeping-the-player-in-control) applies throughout. Mira applies known consequences, asks about choices and allows corrections. Automation can expand without making a complete rules check necessary for every action.

| Feature                                                     | Name            | Player outcome and boundary                                                                                                                                                                   |
| ----------------------------------------------------------- | --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [MIR-69](../../planning/Features/MIR-69-death-saves.md)     | Death saves     | Follow successes and failures at zero hit points alongside MIR-1.                                                                                                                             |
| [MIR-70](../../planning/Features/MIR-70-ongoing-effects.md) | Ongoing effects | Track the source, remaining duration and impact of an effect and use actions it makes available. MIR-2 covers conditions.                                                                     |
| [MIR-71](../../planning/Features/MIR-71-concentration.md)   | Concentration   | Know what I am concentrating on, recognise when a check is due and end concentration.                                                                                                         |
| [MIR-72](../../planning/Features/MIR-72-one-off-rulings.md) | One-off rulings | Waive a cost or apply a temporary bonus for this situation. Lasting [personal rule settings (MIR-102)](a-character-management.md#after-100--editing-and-progression) stay with the character. |
| [MIR-73](../../planning/Features/MIR-73-personal-time.md)   | Personal time   | Advance rounds or elapsed game time for effects and time-based recovery (MIR-57) without a shared encounter. How time advances outside combat remains open.                                   |

### Playing a turn

I can [play the turn at the table](../concepts/session-mode.md#playing-a-turn) and record it afterwards without entering rolls or choosing targets. Guidance, digital dice and target selection are independent choices.

| Feature                                                            | Name                   | Player outcome and boundary                                                                                                                                       |
| ------------------------------------------------------------------ | ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [MIR-74](../../planning/Features/MIR-74-general-actions.md)        | General actions        | Perform a standard action such as Dodge or improvise one. Apply known consequences automatically and let the table decide exceptions.                             |
| [MIR-75](../../planning/Features/MIR-75-attacks.md)                | Attacks                | Resolve weapon, unarmed and natural attacks, including distinct hits in a sequence. [MIR-4](a-character-management.md#read-only-sheet) explains the alternatives. |
| [MIR-76](../../planning/Features/MIR-76-casting.md)                | Casting                | Cast a spell at a chosen level, account for its cost once and track applicable effects with MIR-70 and MIR-71. A spell attack is part of the cast.                |
| [MIR-77](../../planning/Features/MIR-77-abilities.md)              | Abilities              | Use a class, species, feat or custom ability and account for its costs and effects.                                                                               |
| [MIR-78](../../planning/Features/MIR-78-checks-and-saves.md)       | Checks and saves       | Make ability, skill and tool checks and saving throws with the relevant modifiers. Track death saves separately (MIR-69).                                         |
| [MIR-79](../../planning/Features/MIR-79-item-use.md)               | Item use               | Use any item, even an unidentified one, for a purpose I describe. Apply known effects and charge costs. Consuming a unit belongs to MIR-10.                       |
| [MIR-80](../../planning/Features/MIR-80-readied-actions.md)        | Readied actions        | Choose an action and describe a trigger. Decide when it occurs, then act or let the opportunity pass. Account for known costs and effects once.                   |
| [MIR-81](../../planning/Features/MIR-81-movement.md)               | Movement               | See current movement by mode. Optionally track distance and extra costs such as difficult terrain without a digital map.                                          |
| [MIR-82](../../planning/Features/MIR-82-action-economy.md)         | Action economy         | Opt into automatic tracking of actions, bonus actions and reactions. Correct the record or override a warning and keep playing.                                   |
| [MIR-83](../../planning/Features/MIR-83-guided-resolution.md)      | Guided resolution      | Enter physical rolls, include extra dice and bonuses and follow the result through hit and damage where applicable.                                               |
| [MIR-84](../../planning/Features/MIR-84-optional-digital-rolls.md) | Optional digital rolls | Choose to roll digitally when useful. Consuming a potion never automatically rolls healing (AC-001).                                                              |
| [MIR-85](../../planning/Features/MIR-85-targets.md)                | Targets                | Record different outcomes for one or more known or improvised targets without needing connected players.                                                          |

### Controlling forms and creatures

[Preparing companions and forms (MIR-36 and MIR-37)](a-character-management.md#long-term-vision--exploring-and-preparing) is distinct from [playing them](../concepts/session-mode.md#playing-more-than-one-form-or-creature).

| Feature                                                         | Name                | Player outcome and boundary                                                                              |
| --------------------------------------------------------------- | ------------------- | -------------------------------------------------------------------------------------------------------- |
| [MIR-86](../../planning/Features/MIR-86-transformations.md)     | Transformations     | Switch repeatedly between forms and return to my usual form while playing the same character.            |
| [MIR-87](../../planning/Features/MIR-87-lasting-companions.md)  | Lasting companions  | Run a companion, familiar or mount with its own actions, health and resources.                           |
| [MIR-88](../../planning/Features/MIR-88-temporary-creatures.md) | Temporary creatures | Control one or more summons and follow when their presence ends.                                         |
| [MIR-89](../../planning/Features/MIR-89-multiple-figures.md)    | Multiple figures    | Switch between independent characters I control, including a delegated or shared figure when authorised. |

## Offline play after 1.0.0

[MIR-11](../../planning/Features/MIR-11-offline-play.md) Resume a loaded character offline, use the rules needed for play, record actions and reconcile pending changes on reconnect (REQ-008, AC-002, AC-003). This shares reconciliation with [MIR-33](a-character-management.md#long-term-vision--exploring-and-preparing). Independent [offline rule lookup (MIR-56)](d-compendium-usage.md#proposed-offline-lookup-after-100) and live group interactions are separate outcomes.

## Shared outcomes

I track active conditions (MIR-2), [read the rule from my sheet (MIR-90)](d-compendium-usage.md#reading-a-rule) and act from the details (MIR-67). I can also [browse by category (MIR-53)](d-compendium-usage.md#reading-a-rule) without an active condition or compare its German and English names (MIR-54). The [character sheet](a-character-management.md#shared-outcomes-and-limits) and session mode share the same character.

[Possessions and equipment (MIR-21 and MIR-22)](a-character-management.md#first-release--preparing-for-play-and-keeping-a-record) include unidentified items and equipment choices. Using an item (MIR-79) can invoke a spell (MIR-76) or ability (MIR-77). The same activation spends its charges once. Consuming an item (MIR-10) reduces its quantity. [Selective recovery (MIR-45)](a-character-management.md#long-term-vision--playing-together-and-looking-back) restores an earlier character choice. The group handles discrepancies in that rare case. Undoing a live action after someone else has acted on it remains [open](../concepts/session-mode.md#questions-that-remain-open).

### Boundaries with shared play

[MIR-G](../epics.md#g--running-a-session) covers joining and following a live encounter, including initiative, shared time and public states. MIR-85 can describe healing another character without changing their record. Applying that healing to a connected character requires permission. [MIR-41](h-campaign-management.md#sharing-character-information) controls visibility only. [Delegating control](../concepts/session-mode.md#questions-that-remain-open) remains open between live play and [campaign management](../epics.md#h--campaign-management).

A [shared chronicle](../epics.md#i--campaign-wiki-and-chronicle) and [optional AI assistance](../epics.md#ai-assistance) go beyond the personal recap. [Longer-term documentation ideas](../concepts/session-mode.md#remembering-the-evening), tactical advice and map-based targeting remain open.
