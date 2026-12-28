---
owner: MIR-B
stage: agreed
---

# Session mode

[MIR-B](../epics.md#b--session-mode) covers play at the table. The [session mode features](../features/b-session-mode.md) link the outcomes below to their requirements.

Can I leave my paper sheet at home and still give the people around the table my full attention? That is the test for session mode. A player should be able to put the phone down for a whole turn, then catch up in a few seconds.

This concept expands the [product vision](../vision.md). It describes the intended experience. [Product requirements and acceptance](../product.md) and the [roadmap](../../planning/Roadmap.md) retain their own scope and delivery decisions.

## Starting an evening

MIR-7 covers starting and resuming a session. MIR-8 covers correcting a mistake.

A player can start a personal session with a character at any time, as easily as switching views. No campaign, connected Dungeon Master (DM) or other Mira user is required. Joining a shared game adds ways to play together, even if some people at the table use paper.

Before play, a player can set a goal in a [private note (MIR-20)](../features/standalone.md#personal-notes), such as asking the smith about a sword. The play overview brings that goal back when the player resumes. A session needs no written goal.

The session records the starting state. A gameplay action requires an active session for that character. Players can [edit the character and correct current values](character-management.md#playing-and-keeping-a-record) at any time. Changes take effect on the character immediately. Players can undo an individual action, pause and resume, finish, correct a finished session or record a past evening played on paper.

After 1.0.0, [abandoning a session (MIR-59)](../features/b-session-mode.md#following-an-evening) can undo its gameplay consequences. A player gets spent spell slots back and loses the sword found that evening. A corrected language, a biography edit and new favourites survive.

## Finding what matters on a phone

In combat, players need to see their remaining hit points (MIR-1) and understand active conditions (MIR-2). Between encounters, players can check remaining spell slots (MIR-9) and other limited uses (MIR-57), then preview recovery on a rest (MIR-58).

Key values stay in sight and favourite actions stay within reach. Mira makes a useful selection for each character from the outset. Players can pick favourites, reorder content and show or hide it for each character without having to build a dashboard.

The scene can change at the table before anyone touches a phone. In 1.0.0, players choose their own [focus (MIR-66)](../features/b-session-mode.md#playing-from-a-phone) manually (K2b). Remembering the last focus across sessions (K2a) and suggesting a switch based on the situation (K2c) are medium-priority backlog items.

| Focus              | What comes forward                                                                                                                |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| General            | Character overview, frequently used abilities, resources and quick notes                                                          |
| Combat             | Attacks, spells, defences, hit points, temporary hit points, Bloodied, death saves, conditions, concentration and ongoing effects |
| Exploration        | Perception, skills, tools, light, movement and travel                                                                             |
| Social interaction | Relevant skills, languages, people and notes                                                                                      |

A short or long rest is an action. Players can preview what they would recover, including hit dice, spell slots and class resources.

An active effect leads directly to its source, duration and consequences. A condition leads to the applicable rules and house rules. A player looking up an item or spell can use it there and return to the same point in play. Finding a suitable countermeasure on the player's behalf remains a longer-term idea.

## Playing a turn

In 1.0.0, consuming an item such as a potion (MIR-10) requires a connection. If the response is lost, the player can see that the outcome is uncertain and retry without spending a second potion.

**During a turn.** A player can attack, use an ability, take a standard action such as Dodge or improvise. Mira applies clear consequences and leaves rulings to the table. Checks and saving throws share the same way to find modifiers and use physical dice. Death saves have their own record.

A player with nine metres of movement walks three metres, attacks and continues through difficult terrain. Mira shows the movement available in each mode. Players who want a running total can record distance and account for terrain, climbing, swimming or standing up. A physical map is enough.

A player can ready a bow attack for when a guard opens a door. The player chooses the action, describes the trigger and decides whether it happens. The opportunity can expire unused. As automation expands, Mira can track costs already paid, concentration and the reaction used to follow through without charging twice.

Players can opt into automatic tracking of actions, bonus actions and reactions. If a reaction appears spent, Mira can flag that and let the player correct it or continue. Players can leave tracking off and play a whole turn away from the phone.

**At the table.** A player can announce a spell, roll physical dice, add bonuses and tell the DM the result. Afterwards, recording the cast is enough for Mira to spend the appropriate slot and track concentration where applicable. Recording individual rolls, bonuses or damage for statistics is optional.

**With guidance.** For an attack, the player can enter the physical die results, including extra dice from active effects. Mira combines them with known modifiers and shows the total. The DM can call the hit or Mira could recognise it when enough information is available. The player can then enter damage dice and see the breakdown. The steps depend on the action. Digital rolling remains an optional idea, with its scope open. Consuming a potion never automatically rolls healing (AC-001).

**With targets.** Players can track only their own expenditure, choose one or several known targets, or add an unknown target on the spot. Outcomes can differ by target. Connected characters can receive effects according to their permissions. Determining who falls inside an area on a shared map remains a longer-term idea.

### Keeping the player in control

Mira applies unambiguous consequences automatically and asks when a choice or ruling matters. The player can see what changed together, correct a value, waive a cost for one cast or add a temporary effect with an expiry condition. Recurring exceptions can become character or campaign house rules. How finely players can edit individual consequences remains open.

Mira draws attention to concentration checks, expiring effects, critical changes such as reaching zero hit points, and group events such as an approaching turn. Players can opt into reminders about available reactions and unused opportunities. Tactical advice remains a longer-term idea.

### Making room for surprises

A player can put an unidentified warm crystal in a pack with only a short description. Weight, value and properties can stay unknown. When the party identifies it weeks later, the player can fill in the details without losing the story of where it came from. An improvised item might eventually become reusable homebrew.

With free item use (MIR-79), any item can be used in play, even if it is unidentified, unequipped or has no recorded effect. A player might wedge a door with the crystal or secure it with a rope. The table decides what happens. Mira applies only known consequences. Using a wand can spend a charge and cast a spell while the player keeps the wand. A creative use does not unlock powers that require attunement. Drinking a potion reduces the quantity.

The same freedom applies to improvised equipment, temporary bonuses, new resources with limited uses, people and places encountered without preparation.

## Playing more than one form or creature

**Transformations** change how the same character plays. A druid might scout as a rat, slip through a courtyard as a cat and later take the form of a giant octopus. Frequent changes of form and returning to the character's usual form belong to ordinary play.

**Companions** have their own values, resources and actions alongside the character. They include animal companions, familiars, mounts and summons that may disappear when an effect ends.

**Other figures** can be controlled independently. A player might run two characters, take over an absent player's character with permission or share responsibility for a creature with the group.

## Playing together

Players can follow initiative, the round, the active participant and public conditions live. They can hand over items or heal each other. The DM can reveal maps and handouts, distribute loot or offer changes such as damage and conditions. Discoveries can become part of a shared journal.

**Control.** Each player decides who can apply which changes directly. Sensible defaults should keep setup short. The exact defaults and how delegated changes fit the [existing access boundaries](../product.md#beyond-the-mvp) remain open.

**Visibility.** The starting point is public character information, approximate health and visible effects or conditions. Over time, individual sharing choices could cover exact values, remaining resources, enemy descriptions, discovered strengths and weaknesses, and information entrusted to selected people. Permission to see something and permission to change it are separate choices.

**Connection loss in 1.0.0.** The player can still read the open sheet and see the interruption and save status. Recording further actions requires a connection. [Online reliability](../product.md#connectivity) includes protection against conflicting changes on another device.

**Offline play after 1.0.0.** With [MIR-11](../features/b-session-mode.md#offline-play-after-100), personal play continues in full with a loaded character, including the rules needed to play it. Live interactions pause and pending changes stay visible. When connectivity returns, Mira reconciles changes and brings incompatible versions to the players' attention.

## Keeping time across evenings

Ending a session has no effect of its own on the world or the character.

In shared combat, the initiative tracker advances the round when the last turn ends. The DM need not advance the round separately. A full round represents about six seconds of game time, so ten rounds represent a minute. Effects can follow the relevant turns and rounds. A player without a shared encounter can advance rounds or elapsed time for personal effects. How to represent the passage of time outside combat remains open.

If play stops mid-combat, the next evening can pick up with the same initiative, round, active participant and actions already spent. Health, resources, concentration, conditions and remaining durations carry over, as do the in-world date, time, location, weather and surroundings. Players can return to their notes and intentions and [choose their focus](#finding-what-matters-on-a-phone).

Time can restore resources independently of a rest. If a wand regains charges at dawn, the player can recover those uses when dawn arrives, even after a night on watch. [Limited uses and rests](../features/b-session-mode.md#spending-resources-and-resting) cover these distinct occasions.

A group might always finish combat before stopping and usually take a long rest without consuming supplies before the next session. That is a table convention with room for exceptions. A campaign could offer that rest when play resumes.

## Remembering the evening

The [action history (MIR-61)](../features/b-session-mode.md#following-an-evening) can tell a player when they acquired a sword. The same event can appear in the [character’s change history (MIR-25)](../features/a-character-management.md#after-100--editing-and-progression). A player can finish the evening without writing a report. After 1.0.0, a quick note can record why they promised to return the sword. It stays private and belongs to both the character and that evening.

A [personal recap (MIR-63)](../features/b-session-mode.md#following-an-evening) brings the evening's recorded changes, notes, unfinished personal goals and open questions together. The [campaign chronicle](../epics.md#i--campaign-wiki-and-chronicle) connects shared discoveries, people, places and plans for next time. Private notes stay private unless explicitly shared. As a longer-term option, the personal recap could include statistics drawn only from recorded events.

Longer-term ideas include marking key moments, linking notes as they are written, recording voice memos, contributing to a group journal, answering recap prompts and assembling a draft from known events. Optional AI assistance could turn explicitly shared material into a narrative for review. Recording and transcribing an entire evening is a separate possibility that requires everyone's consent.

## Questions that remain open

- **Delegated control** · [MIR-89](../features/b-session-mode.md#controlling-forms-and-creatures) covers switching between figures I am authorised to play. Should granting control be a separate feature? Which decisions belong to [live play](../epics.md#g--running-a-session) and which defaults belong to [campaign management](../epics.md#h--campaign-management)? [MIR-41](../features/h-campaign-management.md#sharing-character-information) governs visibility only.
- **Undo across characters** · What happens when a player restores a session after giving away an item or undoes healing after the recipient has taken another turn?
- **Concurrent changes** · How should the group reconcile an offline correction with a change applied by another participant?
- **Attention** · How can reminders and multiple creatures stay manageable on a small screen during a busy turn?
- **Shared memory** · How can a group recap preserve different levels of knowledge and make gaps in the record clear?
