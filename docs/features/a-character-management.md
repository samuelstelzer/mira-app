# A · Character management

[Epic A](../epics.md#a--character-management) follows a player from a first draft or paper sheet to a personal chronicle. The [concept](../concepts/character-management.md) describes the experience.

[Mira 1.0.0 runs online](../product.md#connectivity). F006 keeps the open sheet readable during an interruption. Reopening it offline and making changes without a connection belong to [later capabilities](../epics.md#offline-use-after-100).

## Read-only sheet

| Feature  | Player outcome                                                      | Source                                                  |
| -------- | ------------------------------------------------------------------- | ------------------------------------------------------- |
| **F003** | Explore the sheet and return from a detail without losing my place. | [Sheet navigation](../../specs/features/sheet.md)       |
| **F004** | Trace a bonus and compare available actions.                        | [Training and actions](../../specs/features/actions.md) |
| **F005** | Read my character’s profile and follow personal connections.        | [Profile](../../specs/features/profile.md)              |
| **F006** | Open a character, refresh the sheet and recover from a failed load. | [Read contract](../../specs/features/read.md)           |

Keep useful views already available. The [full sheet specifications](../../specs/README.md#player-goals) describe the long-term experience. New views for deferred features can follow those features, including structured relationships, notes, containers and load. Completing every read-only journey is outside the [1.0.0 acceptance criteria](../development/releases.md#accepting-100).

## Feature boundaries

The first two groups describe the proposed 1.0.0 experience for a player bringing a paper character to an online game. Later enhancements are listed separately. Priority labels express preferences for those enhancements.

### First release · Getting a character ready

Players [enter an existing character](../concepts/character-management.md#bringing-an-existing-character-or-creating-a-new-one) at any level through ordinary editing. They can leave earlier choices unknown. Neither a campaign nor a dedicated transfer assistant is required.

| Feature  | Name                   | Player outcome and boundary                                                                                                                                   |
| -------- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **F012** | Character selection    | Recognise, switch between and archive my characters. F006 opens the selected sheet.                                                                           |
| **F016** | Character editing      | Enter and correct scores, origin, training, classes and level choices, including manually adding a level. Distinguish corrections from character development. |
| **F017** | Rule selection         | Choose applicable published material and versions, including individual 2014 and 2024 variants.                                                               |
| **F102** | Personal rule settings | Adjust known rule parameters for this character, such as the number of attunement slots.                                                                      |
| **F099** | Abilities and feats    | Record acquired abilities, feats, blessings and passive effects, including their sources when known.                                                          |
| **F100** | Known spells           | Record spells learned or lost and where they came from. Preparing a selection for play belongs to F023.                                                       |
| **F101** | Individual values      | Keep a stated total alongside the calculation or record a known modifier of uncertain origin. F003 and F004 explain the result.                               |
| **F019** | Profile editing        | Record a name, basic identity and free text for appearance, history and relationships. F005 covers reading the profile.                                       |

For F099 and F100, I can record a missing ability or spell with what I know about its use, range, duration, cost and available uses. Mira can track supported properties even when the full definition is missing. Changing the mechanics of an existing ability or spell comes later (F113). I can see issues where I edit or inspect a value and recognise deliberate exceptions.

### First release · Preparing for play and keeping a record

New characters start with full resources. Use the ordinary [session actions](b-session-mode.md#online-play) to reflect prior expenditure. The sheet explains current values and their sources. Reviewing past edits comes later (F025).

| Feature  | Name               | Player outcome and boundary                                                                                                                                                                          |
| -------- | ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **F021** | Possessions        | Record what I receive or give away, quantities, names and descriptions. Leave unknown properties of unidentified items open.                                                                         |
| **F103** | Individual items   | Give one item its own supported bonuses, actions, charges or effects without changing other copies.                                                                                                  |
| **F104** | Money              | Track balances by currency and record income and spending independently of item changes.                                                                                                             |
| **F022** | Equipment          | Equip or attune an item and see its effects, actions and available charges. [F010](b-session-mode.md#online-play) covers consumption and [F079](b-session-mode.md#playing-a-turn) covers activation. |
| **F023** | Spell preparation  | Choose prepared spells and distinguish them from permanent grants. [F009](b-session-mode.md#spending-resources-and-resting) covers slot use.                                                         |
| **F024** | Personal resources | Use the resources supplied by known abilities or configure personal limits, shared pools and recovery. [F057 and F058](b-session-mode.md#spending-resources-and-resting) cover spending and resting. |

### After 1.0.0 · Editing and progression

| Feature  | Name                            | Player outcome and boundary                                                                                                                                    |
| -------- | ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **F013** | Independent copy                | Keep an independent variant of my current character and compare the two manually. Medium priority.                                                             |
| **F014** | Paper transfer                  | Work through a paper sheet with support for finding and filling gaps. F016 already lets me enter the character manually.                                       |
| **F015** | Guided creation                 | Turn a character idea into a playable new character with guidance on prerequisites, choices and their consequences.                                            |
| **F018** | Next level                      | Add a level with guidance on the choices it brings. High priority. Longer term, preview and compare class, multiclass and hit point options before committing. |
| **F025** | Change history                  | See previous values, changes and reasons across evenings. Follow a change back to the [action that caused it (F061)](b-session-mode.md#following-an-evening).  |
| **F105** | Containers and load             | Organise belongings in containers and understand carried weight and capacity. F034 extends this to belongings kept elsewhere.                                  |
| **F107** | Current game state              | Set current health, remaining uses, conditions and active effects directly, without inventing actions. High priority.                                          |
| **F108** | Character review                | Review known conflicts, missing information and outstanding choices across the sheet. Longer term, explore explanations and suggested corrections.             |
| **F112** | Missing character options       | Supply basic properties for an unavailable class, subclass, species or background. Low priority.                                                               |
| **F113** | Individual abilities and spells | Change supported properties for one character, such as the damage type of a known spell. Low to medium priority.                                               |

After 1.0.0, F019 adds the structured fields of a paper profile and personal portrait and illustration uploads. Motivations, titles, honours and a personal media collection across areas belong to the longer-term vision.

### Backup and recovery after 1.0.0

| Feature  | Name                        | Player outcome and boundary                                                                                                          |
| -------- | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| **F026** | Character export and import | Save a complete Mira character file and restore it through validated import with conflict preview (REQ-009, AC-004, AC-007).         |
| **F109** | Automatic recovery points   | Return to an earlier complete character state saved by Mira, even without a manual export. F045 covers an individual earlier choice. |

[Personal data recovery (F111)](k-accounts-and-access.md#personal-data-recovery) covers the account as a whole. [Operational backups](../operations.md#infrastructure) protect the service.

### Printing and sharing after 1.0.0

| Feature  | Name             | Player outcome and boundary                                                |
| -------- | ---------------- | -------------------------------------------------------------------------- |
| **F027** | Paper sheet      | Print a character sheet I can play from away from Mira.                    |
| **F028** | Selected summary | Give someone a readable snapshot containing only the information I choose. |

### Long-term vision · Exploring and preparing

[Between games](../concepts/character-management.md#exploring-choices-between-games), players can explore character ideas and prepare for play. A player can use either kind of saved selection independently when the game allows a change.

| Feature  | Name                   | Player outcome and boundary                                                                                                                                               |
| -------- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **F029** | Reconstruction         | Fill gaps in a transferred character’s earlier choices with guidance while leaving uncertain facts open.                                                                  |
| **F030** | Character design       | Discover which character fits a story or desired play style and explore combinations without having to create the character.                                              |
| **F032** | Saved spell selections | Keep and reuse alternative sets of prepared spells. F023 covers the current selection.                                                                                    |
| **F106** | Equipment sets         | Keep and reuse equipment combinations independently of spell preparation. F022 covers what I wear now.                                                                    |
| **F033** | Offline editing        | Prepare, edit and advance an existing character using available material offline. Share reconciliation with [F011](b-session-mode.md#offline-play-after-100) after 1.0.0. |
| **F034** | Stored belongings      | Locate possessions and money across storage places and distinguish ownership from immediate access.                                                                       |
| **F036** | Lasting companions     | Develop a companion with its own possessions and history, including a familiar that returns between summons.                                                              |
| **F037** | Forms                  | Compare and favourite known forms, personalise their appearance and use custom creatures under existing transformation rules.                                             |

A collection of templates for recurring summons could help with preparation. [F086–F089](b-session-mode.md#controlling-forms-and-creatures) cover changing forms and controlling creatures in play, including temporary summons (F088).

### Long-term vision · Playing together and looking back

A player can [join a campaign (F038)](h-campaign-management.md#joining-a-campaign) and review how its [rules (F040)](h-campaign-management.md#choosing-campaign-rules) affect their character. These rules can include [shared homebrew (F039)](j-homebrew.md#shared-homebrew). The DM’s authority over rules does not grant access to private information. [Selective sharing (F041)](h-campaign-management.md#sharing-character-information) governs ongoing visibility.

A [personal history](../concepts/character-management.md#looking-back) can connect to [an item’s history (F035)](i-campaign-wiki-and-chronicle.md#item-history) even after the character gives it away. Possessions and equipment still describe the item’s current effects on the character.

| Feature  | Name                   | Player outcome and boundary                                                                                                                                 |
| -------- | ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **F110** | Personal relationships | Record connections to people, places and organisations independently of a campaign and later link them to the shared world.                                 |
| **F042** | Perceived identities   | Let different people know my character under different identities.                                                                                          |
| **F043** | Character collection   | Revisit drafts, related copies and former characters together. Archiving remains independent of a character’s fate in the world.                            |
| **F044** | Personal chronicle     | Link development, relationships, promises and goals to people and events in the campaign, even after retirement.                                            |
| **F045** | Selective recovery     | Restore an earlier choice while keeping later unrelated changes. This rare case needs no separate group workflow. Players resolve discrepancies themselves. |

### Optional extensions

These [possibilities](../concepts/character-management.md#optional-extensions-and-boundaries) can each be left out without weakening the corresponding core journey.

| Feature  | Name              | Player outcome and boundary                                                                                                                                  |
| -------- | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **F031** | Trial changes     | Compare several edits together and adopt or discard them as a group. Low priority. A shared way to experiment with new and existing characters could follow. |
| **F046** | Future paths      | Compare development over several levels beyond F018.                                                                                                         |
| **F047** | Development goals | Explore different ways to reach a personal ambition.                                                                                                         |
| **F048** | Historical copy   | Start an independent variant from an earlier state. F013 starts from the current character.                                                                  |
| **F049** | External exchange | Move a character between Mira and other applications beyond the Mira backup in F026.                                                                         |
| **F050** | Sheet preferences | Rearrange or hide parts of the full sheet independently of session favourites.                                                                               |

Possible additions include comparing dated character states (F025) and reconciling a whole paper game state at once (F107).

## Shared outcomes and limits

[Personal notes (F020)](standalone.md#personal-notes) and [linked notes (F052)](standalone.md#linked-notes) work across areas. A [personal annotation (F051)](standalone.md#personal-annotations) can belong to a spell on my sheet or to the rule itself.

[Session mode](b-session-mode.md) and the sheet use the same character. A player can return to play after a correction or advancement. F001 and F002 cover health and conditions, F007 and F008 cover session continuity and corrections, F009 and F010 cover expenditure, and [F011](b-session-mode.md#offline-play-after-100) covers later offline play. [Controlling creatures during play](../concepts/session-mode.md#playing-more-than-one-form-or-creature) stays with Epic B.

When I follow a bonus to its source in F004, I can [read the rule (F090)](d-compendium-usage.md#reading-a-rule) with its edition and citation. I can also [compare terms (F054) or investigate supporting evidence (F055)](d-compendium-usage.md#understanding-terms-sources-and-differences). Choosing which rules apply to my character stays with F017.

[Open concept questions](../concepts/character-management.md#questions-at-the-boundaries) cover visibility, campaign entry and incompatible personal content. Campaign exit, transfers between campaigns, estate or vehicle management, arbitrary transformation mechanics and coordinated reversals across characters have no feature here.
