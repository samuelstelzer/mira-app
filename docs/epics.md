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

### Proposed feature boundaries

F003–F006 keep their existing scope. The following entries propose how to divide the agreed experience into independently useful outcomes. The groupings are proposals where the concept leaves the release scope open. IDs carry no delivery order. [First release](concepts/character-management.md#what-a-first-release-should-offer) means a useful first version of each capability, with no commitment to ship them together or in Mira 1.0.

#### First release · Getting a character ready

Players can [transfer a paper record or create a new character](concepts/character-management.md#bringing-an-existing-character-or-creating-a-new-one). Restoring a saved Mira export belongs to F026. Each can lead to a playable character without a campaign.

| Feature  | Name                | Player outcome and boundary                                                                                                                                             |
| -------- | ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **F012** | Character selection | Recognise, switch between and archive my characters. F006 opens the selected sheet.                                                                                     |
| **F013** | Independent copy    | Try another version of a character from its current state while keeping the original intact.                                                                            |
| **F014** | Paper transfer      | Play at any level with gaps in my history. Keep a recorded total distinct from a known bonus with an unknown source.                                                    |
| **F015** | Guided creation     | Build a new character with explanations, prerequisites and previews of my choices.                                                                                      |
| **F016** | Character editing   | Correct or change attributes, classes, training, features and known spells with rule guidance and explicit exceptions. Keep corrections distinct from in-world changes. |
| **F017** | Personal rules      | Combine 2014 and 2024 sources, personal house rules and custom content for my character. F003 and F004 explain the results.                                             |
| **F018** | Next level          | Compare my next class and hit point choices, including multiclassing, and apply one level of advancement.                                                               |
| **F019** | Profile editing     | Describe appearance, biography, personality and goals and choose a portrait. F005 covers reading the profile.                                                           |
| **F020** | Private notes       | Keep and update personal notes for one character, independently of sharing or a session.                                                                                |

#### First release · Preparing for play and keeping a record

These outcomes extend [the sheet](concepts/character-management.md#understanding-and-playing-the-character) and [the record of play](concepts/character-management.md#playing-and-keeping-a-record). Reading an explanation, changing a choice and spending a resource serve different needs.

| Feature  | Name                | Player outcome and boundary                                                                                                    |
| -------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| **F021** | Possessions         | Record what I receive or give away, including custom or unidentified items. Organise quantities, containers, weight and money. |
| **F022** | Equipment           | Equip or attune an item and see its effects, actions and available charges. F010 covers using it.                              |
| **F023** | Spell preparation   | Choose spells for play and distinguish my selections from permanent grants. F009 covers spending slots.                        |
| **F024** | Personal resources  | Set up limited uses and recovery for a character ability so I can track it during play with F009.                              |
| **F025** | Change history      | Trace how a value or choice changed and distinguish a correction from an advancement. This is desirable from the outset.       |
| **F026** | Backup and recovery | Keep a complete Mira export, review conflicts on import and recover an earlier state (REQ-009).                                |
| **F027** | Paper sheet         | Print a character sheet I can play from away from Mira.                                                                        |
| **F028** | Selected summary    | Give someone a readable snapshot containing only the information I choose.                                                     |

#### Long-term vision · Exploring and preparing

[Between games](concepts/character-management.md#exploring-choices-between-games), players can revisit decisions without interrupting play. [Possessions, companions and forms](concepts/character-management.md#preparing-possessions-companions-and-forms) extend what they can prepare.

| Feature  | Name               | Player outcome and boundary                                                                                                   |
| -------- | ------------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| **F029** | Reconstruction     | Fill gaps in a transferred character’s earlier choices with guidance while leaving uncertain facts open.                      |
| **F030** | Character design   | Start with a story or desired play style and explore how different combinations would feel in play.                           |
| **F031** | Trial changes      | Compare several edits together against my current character and adopt or discard them as a group.                             |
| **F032** | Saved preparations | Keep spell and equipment selections for different situations and apply them when play allows.                                 |
| **F033** | Offline editing    | Prepare, edit and advance an existing character using available material offline. Reuse F011 for reconciliation.              |
| **F034** | Stored belongings  | Locate possessions and money across storage places and distinguish ownership from immediate access.                           |
| **F035** | Item history       | Follow one item through changes of hands, powers and condition back to its origin.                                            |
| **F036** | Companions         | Develop a lasting companion with its own possessions and history, or keep just what a brief summon needs.                     |
| **F037** | Forms              | Compare and favourite known forms, personalise their appearance and use custom creatures under existing transformation rules. |

#### Long-term vision · Playing together and looking back

[Campaign rules](concepts/character-management.md#playing-by-the-groups-rules) govern play. [Personal history](concepts/character-management.md#looking-back) and access to private information remain separate from the DM’s authority over rules.

| Feature  | Name                 | Player outcome and boundary                                                                                                                                                              |
| -------- | -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **F038** | Campaign membership  | Create a character under the group’s rules or bring in an unbound character and review adjustments.                                                                                      |
| **F039** | Shared homebrew      | Reuse custom origins, items, spells and abilities across the group with the same kinds of effects as published content.                                                                  |
| **F040** | Campaign rules       | As DM, change shared rules for future play without individual approval. Players can understand the impact and record individual exceptions subject to DM authority. Earlier gains stand. |
| **F041** | Selective sharing    | Choose what individual people, the group or the DM can see over time. This grants no editing rights.                                                                                     |
| **F042** | Perceived identities | Let different people know my character under different identities.                                                                                                                       |
| **F043** | Character collection | Revisit drafts, related copies and former characters together. Archiving remains independent of a character’s fate in the world.                                                         |
| **F044** | Personal chronicle   | Link development, relationships, promises and goals to people and events in the campaign, even after retirement.                                                                         |
| **F045** | Selective recovery   | Restore an earlier choice while keeping later unrelated changes. This rare case needs no separate group workflow. Players resolve discrepancies themselves.                              |

#### Optional extensions

These [possibilities](concepts/character-management.md#optional-extensions-and-boundaries) can each be left out without weakening the corresponding core journey.

| Feature  | Name              | Player outcome and boundary                                                                 |
| -------- | ----------------- | ------------------------------------------------------------------------------------------- |
| **F046** | Future paths      | Compare development over several levels beyond F018.                                        |
| **F047** | Development goals | Explore different ways to reach a personal ambition.                                        |
| **F048** | Historical copy   | Start an independent variant from an earlier state. F013 starts from the current character. |
| **F049** | External exchange | Move a character between Mira and other applications beyond the Mira backup in F026.        |
| **F050** | Sheet preferences | Rearrange or hide parts of the full sheet independently of session favourites.              |
| **F051** | Contextual notes  | Attach a personal reminder to a particular spell, item, value or ability.                   |
| **F052** | Linked notes      | Connect those reminders to rules, past events and other notes.                              |

### Shared outcomes and limits

[Session mode](#session-mode) and the sheet use the same character. A player can return to play after a correction or advancement. F001 and F002 cover health and conditions, F007 and F008 cover session continuity and corrections, F009 and F010 cover expenditure, and F011 covers playing a loaded character offline. [Controlling creatures during play](concepts/session-mode.md#playing-more-than-one-form-or-creature) stays with Epic B.

[Campaign entry](concepts/character-management.md#questions-at-the-boundaries) still leaves incompatible personal content open. Campaign exit, transfers between groups, estate or vehicle management, arbitrary transformation mechanics and coordinated reversals across characters have no feature here.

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

The index covers character management and selected session outcomes. Other [ideas](vision.md#ideas-to-explore) can stay in the vision until their boundaries are clear.
