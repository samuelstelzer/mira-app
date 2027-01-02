# A · Character management

[MIR-A](../epics.md#a--character-management) follows a player from a first draft or paper sheet to a personal chronicle. The [concept](../concepts/character-management.md) describes the experience. Each feature counts once, according to its main outcome.

| Scope               | Features | What it covers                                                                                                                                                                                  |
| ------------------- | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| First release (v1)  | 16       | [Read the sheet](#read-only-sheet), [enter one character](#first-release--getting-a-character-ready) and [prepare for play](#first-release--preparing-for-play-and-keeping-a-record).           |
| Backlog             | 16       | [Manage and develop characters](#after-100--editing-and-progression), [recover them](#backup-and-recovery-after-100) and [print or share a snapshot](#printing-and-sharing-after-100).          |
| Long-term vision    | 13       | [Explore choices and prepare between games](#long-term-vision--exploring-and-preparing), [play together and revisit a character’s story](#long-term-vision--playing-together-and-looking-back). |
| Optional extensions | 6        | [Experiment, explore future paths and customise the sheet](#optional-extensions).                                                                                                               |

For example, opening a character (MIR-6) counts towards v1 even though live updates across devices come later. Only explicitly agreed priorities are shown. The backlog has no fixed delivery order or release date.

[Mira 1.0.0 runs online](../product.md#connectivity). The open sheet stays readable during an interruption (MIR-6). Reopening it offline and making changes without a connection belong to [later capabilities](../epics.md#offline-use-after-100).

## Read-only sheet

| Feature                                                                | Player outcome                                                                                                                                            | Source                                                  |
| ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| [MIR-3](../../planning/Features/MIR-3-sheet-navigation.md)             | Follow linked details and return directly or step by step with my place, filters and search intact.                                                       | [Sheet navigation](../../specs/features/sheet.md)       |
| [MIR-4](../../planning/Features/MIR-4-value-explanations.md)           | Trace calculated values to their components and sources. Comparing attacks and explaining inactive or conditional effects belong to the long-term vision. | [Training and actions](../../specs/features/actions.md) |
| [MIR-5](../../planning/Features/MIR-5-read-a-profile.md)               | Read a compact profile with the information supplied through MIR-19. Empty optional fields stay out of view.                                              | [Profile](../../specs/features/profile.md)              |
| [MIR-6](../../planning/Features/MIR-6-open-and-refresh-a-character.md) | Open my character after sign-in, retry or refresh manually and see current data again when returning to the app or reconnecting.                          | [Read contract](../../specs/features/read.md)           |

Keep useful views already available. The [full sheet specifications](../../specs/README.md#player-goals) describe the long-term experience. New views for deferred features can follow those features, including structured relationships, notes, containers and load. Completing every read-only journey is outside the [1.0.0 acceptance criteria](../development/releases.md#accepting-100).

## Feature boundaries

One character per player is sufficient for 1.0.0. The four reading journeys above and the two groups below describe the required scope. The linked specifications also cover later additions.

### First release · Getting a character ready

Players [enter an existing character](../concepts/character-management.md#bringing-an-existing-character-or-creating-a-new-one) at any level through the [ordinary editor (MIR-16)](../../specs/features/character-editing.md). They can leave earlier choices unknown. Neither a campaign nor a dedicated transfer assistant is required.

| Feature                                                         | Name                | Player outcome and boundary                                                                                                                                             |
| --------------------------------------------------------------- | ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [MIR-16](../../planning/Features/MIR-16-character-editing.md)   | Character editing   | Enter scores, origin, training, classes and levels with rule guidance. See dependent changes, including lost abilities, and keep corrections distinct from advancement. |
| [MIR-17](../../planning/Features/MIR-17-rule-selection.md)      | Rule selection      | Choose a preferred rule version for new selections and make individual exceptions across 2014 and 2024 material.                                                        |
| [MIR-99](../../planning/Features/MIR-99-abilities-and-feats.md) | Abilities and feats | Receive known grants from species, background, class and level automatically. Make choices and add or correct abilities, feats and blessings.                           |
| [MIR-100](../../planning/Features/MIR-100-known-spells.md)      | Known spells        | Manage learned spells and class lists alongside automatic grants. Keep the sources, costs, prerequisites and casting abilities of the same spell distinct.              |
| [MIR-101](../../planning/Features/MIR-101-individual-values.md) | Individual values   | Override a total or add a positive or negative modifier. Optionally explain its source while retaining the original calculation.                                        |
| [MIR-19](../../planning/Features/MIR-19-profile-editing.md)     | Profile editing     | Record a name, optionally add age, gender, pronouns and alignment, and use free text for appearance, history and relationships.                                         |

For MIR-99 and MIR-100, I can record a missing ability or spell with what I know about its use, range, duration, cost and available uses. Mira can track supported properties even when the full definition is missing. Changing the mechanics of an existing ability or spell comes later (MIR-113). I can see issues where I edit or inspect a value and recognise deliberate exceptions.

### First release · Preparing for play and keeping a record

New characters start with full resources. Use the ordinary [session actions](b-session-mode.md#online-play) to reflect prior expenditure. The sheet explains current values and their sources. Reviewing past edits comes later (MIR-25).

| Feature                                                        | Name               | Player outcome and boundary                                                                                                                       |
| -------------------------------------------------------------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| [MIR-21](../../planning/Features/MIR-21-possessions.md)        | Possessions        | Receive, give away, categorise, search and sort items. Manage stacks and individual copies, including unidentified items with unknown properties. |
| [MIR-103](../../planning/Features/MIR-103-individual-items.md) | Individual items   | Give one item supported bonuses, passive effects, spells, actions or charges. Handle unusual conditions manually.                                 |
| [MIR-104](../../planning/Features/MIR-104-money.md)            | Money              | Track five coin denominations separately, add or subtract amounts and see the total value in gold.                                                |
| [MIR-22](../../planning/Features/MIR-22-equipment.md)          | Equipment          | Equip or attune an item, see its effects and track attunement slots. Review known conflicts and allow deliberate exceptions.                      |
| [MIR-23](../../planning/Features/MIR-23-spell-preparation.md)  | Spell preparation  | Prepare spells with source-specific limits, permanent grants and warnings about excess selections. Allow individual exceptions.                   |
| [MIR-24](../../planning/Features/MIR-24-personal-resources.md) | Personal resources | Use built-in resources or configure named counters with current and maximum uses, short or long rest recovery and links to abilities or items.    |

[Possessions (MIR-21)](../../specs/features/possessions.md) tracks what I own and how much remains. [Equipment (MIR-22)](../../specs/features/equipment.md) follows the effects of wearing or attuning a particular copy.

[Session mode](b-session-mode.md#online-play) covers spending resources, using items and resting. Custom shared pools, dynamic limits and unusual recovery rules belong to the longer-term vision. Built-in resources can already follow their own rules.

### After 1.0.0 · Editing and progression

| Feature                                                                       | Name                            | Player outcome and boundary                                                                                                                                                           |
| ----------------------------------------------------------------------------- | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [MIR-12](../../planning/Features/MIR-12-character-selection.md)               | Character selection             | Switch between several characters and identify them by name, class and level (medium to high priority). Archiving, unarchiving and reopening the last character have medium priority. |
| [MIR-13](../../planning/Features/MIR-13-independent-copy.md)                  | Independent copy                | Keep an independent variant of my current character and compare the two manually. Medium priority.                                                                                    |
| [MIR-14](../../planning/Features/MIR-14-guided-paper-transfer.md)             | Guided paper transfer           | Work through an existing sheet by section, match entries, see gaps and compare recorded values with calculations. Pause and resume with my progress intact. High priority.            |
| [MIR-15](../../planning/Features/MIR-15-guided-creation.md)                   | Guided creation                 | Create a character at level one or a higher level. Resume a draft, check prerequisites and see what my choices change. Medium priority.                                               |
| [MIR-18](../../planning/Features/MIR-18-next-level.md)                        | Next level                      | Add a level with guidance on the choices it brings. High priority. Longer term, preview and compare class, multiclass and hit point options before committing.                        |
| [MIR-25](../../planning/Features/MIR-25-change-history.md)                    | Change history                  | See previous values, changes and reasons across evenings. Follow a change back to the [action that caused it (MIR-61)](b-session-mode.md#following-an-evening).                       |
| [MIR-102](../../planning/Features/MIR-102-personal-rule-settings.md)          | Personal rule settings          | Adjust known parameters such as attunement slots. Configuring all supported rules is a longer-term goal.                                                                              |
| [MIR-105](../../planning/Features/MIR-105-containers-and-load.md)             | Containers and load             | Organise belongings in containers and understand carried weight and capacity. MIR-34 extends this to belongings kept elsewhere.                                                       |
| [MIR-107](../../planning/Features/MIR-107-current-game-state.md)              | Current game state              | Set current health, remaining uses, conditions and active effects directly, without inventing actions. High priority.                                                                 |
| [MIR-108](../../planning/Features/MIR-108-character-review.md)                | Character review                | Review known conflicts, missing information and outstanding choices across the sheet. Longer term, explore explanations and suggested corrections.                                    |
| [MIR-112](../../planning/Features/MIR-112-missing-character-options.md)       | Missing character options       | Supply basic properties for an unavailable class, subclass, species or background. Low priority.                                                                                      |
| [MIR-113](../../planning/Features/MIR-113-individual-abilities-and-spells.md) | Individual abilities and spells | Change supported properties for one character, such as the damage type of a known spell. Low to medium priority.                                                                      |

[Guided transfer and creation](../concepts/character-management.md#guided-transfer-and-creation) start from different information. Ordinary editing (MIR-16) already covers manual entry at any level. Guided transfer (MIR-14) preserves gaps in the original. Reconstructing earlier choices (MIR-29) belongs to the vision. Guided creation (MIR-15) helps me choose ability scores, species, background, classes, feats, spells, equipment and money. Comparing alternatives in depth belongs to the vision.

Expanding the profile (MIR-5) to show the usual structured profile and illustrations has medium priority. Live updates across devices (MIR-6) and exchanging coins or settling purchases against inventory (MIR-104) have low priority.

After 1.0.0, MIR-19 adds the structured fields of a paper profile and personal portrait and illustration uploads. Motivations, titles, honours and a personal media collection across areas belong to the longer-term vision.

### Backup and recovery after 1.0.0

| Feature                                                                 | Name                        | Player outcome and boundary                                                                                                            |
| ----------------------------------------------------------------------- | --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| [MIR-26](../../planning/Features/MIR-26-character-export-and-import.md) | Character export and import | Save a complete Mira character file and restore it through validated import with conflict preview (REQ-009, AC-004, AC-007).           |
| [MIR-109](../../planning/Features/MIR-109-automatic-recovery-points.md) | Automatic recovery points   | Return to an earlier complete character state saved by Mira, even without a manual export. MIR-45 covers an individual earlier choice. |

[Personal data recovery (MIR-111)](k-accounts-and-access.md#personal-data-recovery) covers the account as a whole. [Operational backups](../operations.md#infrastructure) protect the service.

### Printing and sharing after 1.0.0

| Feature                                                      | Name             | Player outcome and boundary                                                |
| ------------------------------------------------------------ | ---------------- | -------------------------------------------------------------------------- |
| [MIR-27](../../planning/Features/MIR-27-paper-sheet.md)      | Paper sheet      | Print a character sheet I can play from away from Mira.                    |
| [MIR-28](../../planning/Features/MIR-28-selected-summary.md) | Selected summary | Give someone a readable snapshot containing only the information I choose. |

### Long-term vision · Exploring and preparing

Players could compare actions and explore synergies (MIR-4), inspect details side by side and search the sheet (MIR-3). Later refinements could include reusable rule selections (MIR-17), richer modifiers (MIR-101) and previews of changes to the character (MIR-16).

A player could identify items against the compendium (MIR-21), configure conditional effects (MIR-103), compare equipment (MIR-22) and use custom currencies with a transaction history (MIR-104). Guidance could cover future abilities (MIR-99), learning spells (MIR-100) and preparing for another day (MIR-23).

[Between games](../concepts/character-management.md#exploring-choices-between-games), players can explore character ideas and prepare for play. A player can use either kind of saved selection independently when the game allows a change.

| Feature                                                            | Name                   | Player outcome and boundary                                                                                                                                                 |
| ------------------------------------------------------------------ | ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [MIR-29](../../planning/Features/MIR-29-reconstruction.md)         | Reconstruction         | Fill gaps in a transferred character’s earlier choices with guidance while leaving uncertain facts open.                                                                    |
| [MIR-30](../../planning/Features/MIR-30-character-design.md)       | Character design       | Discover which character fits a story or desired play style and explore combinations without having to create the character.                                                |
| [MIR-32](../../planning/Features/MIR-32-saved-spell-selections.md) | Saved spell selections | Keep and reuse alternative sets of prepared spells. MIR-23 covers the current selection.                                                                                    |
| [MIR-106](../../planning/Features/MIR-106-equipment-sets.md)       | Equipment sets         | Keep and reuse equipment combinations independently of spell preparation. MIR-22 covers what I wear now.                                                                    |
| [MIR-33](../../planning/Features/MIR-33-offline-editing.md)        | Offline editing        | Prepare, edit and advance an existing character using available material offline. Share reconciliation with [MIR-11](b-session-mode.md#offline-play-after-100) after 1.0.0. |
| [MIR-34](../../planning/Features/MIR-34-stored-belongings.md)      | Stored belongings      | Locate possessions and money across storage places and distinguish ownership from immediate access.                                                                         |
| [MIR-36](../../planning/Features/MIR-36-lasting-companions.md)     | Lasting companions     | Develop a companion with its own possessions and history, including a familiar that returns between summons.                                                                |
| [MIR-37](../../planning/Features/MIR-37-forms.md)                  | Forms                  | Compare and favourite known forms, personalise their appearance and use custom creatures under existing transformation rules.                                               |

A collection of templates for recurring summons could help with preparation. [MIR-86–MIR-89](b-session-mode.md#controlling-forms-and-creatures) cover changing forms and controlling creatures in play, including temporary summons (MIR-88).

### Long-term vision · Playing together and looking back

A player can [join a campaign (MIR-38)](h-campaign-management.md#joining-a-campaign) and review how its [rules (MIR-40)](h-campaign-management.md#choosing-campaign-rules) affect their character. These rules can include [shared homebrew (MIR-39)](j-homebrew.md#shared-homebrew). The DM’s authority over rules does not grant access to private information. [Selective sharing (MIR-41)](h-campaign-management.md#sharing-character-information) governs ongoing visibility.

A [personal history](../concepts/character-management.md#looking-back) can connect to [an item’s history (MIR-35)](i-campaign-wiki-and-chronicle.md#item-history) even after the character gives it away. Possessions and equipment still describe the item’s current effects on the character.

| Feature                                                              | Name                   | Player outcome and boundary                                                                                                                                 |
| -------------------------------------------------------------------- | ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [MIR-110](../../planning/Features/MIR-110-personal-relationships.md) | Personal relationships | Record connections to people, places and organisations independently of a campaign and later link them to the shared world.                                 |
| [MIR-42](../../planning/Features/MIR-42-perceived-identities.md)     | Perceived identities   | Let different people know my character under different identities.                                                                                          |
| [MIR-43](../../planning/Features/MIR-43-character-collection.md)     | Character collection   | Revisit drafts, related copies and former characters together. Archiving remains independent of a character’s fate in the world.                            |
| [MIR-44](../../planning/Features/MIR-44-personal-chronicle.md)       | Personal chronicle     | Link development, relationships, promises and goals to people and events in the campaign, even after retirement.                                            |
| [MIR-45](../../planning/Features/MIR-45-selective-recovery.md)       | Selective recovery     | Restore an earlier choice while keeping later unrelated changes. This rare case needs no separate group workflow. Players resolve discrepancies themselves. |

### Optional extensions

These [possibilities](../concepts/character-management.md#optional-extensions-and-boundaries) can each be left out without weakening the corresponding core journey.

| Feature                                                       | Name              | Player outcome and boundary                                                                                                                                  |
| ------------------------------------------------------------- | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [MIR-31](../../planning/Features/MIR-31-trial-changes.md)     | Trial changes     | Compare several edits together and adopt or discard them as a group. Low priority. A shared way to experiment with new and existing characters could follow. |
| [MIR-46](../../planning/Features/MIR-46-future-paths.md)      | Future paths      | Compare development over several levels beyond MIR-18.                                                                                                       |
| [MIR-47](../../planning/Features/MIR-47-development-goals.md) | Development goals | Explore different ways to reach a personal ambition.                                                                                                         |
| [MIR-48](../../planning/Features/MIR-48-historical-copy.md)   | Historical copy   | Start an independent variant from an earlier state. MIR-13 starts from the current character.                                                                |
| [MIR-49](../../planning/Features/MIR-49-external-exchange.md) | External exchange | Move a character between Mira and other applications beyond the Mira backup in MIR-26.                                                                       |
| [MIR-50](../../planning/Features/MIR-50-sheet-preferences.md) | Sheet preferences | Rearrange or hide parts of the full sheet independently of session favourites.                                                                               |

Possible additions include extracting entries from a photo or PDF during guided transfer (MIR-14), comparing dated character states (MIR-25) and reconciling a whole paper game state at once (MIR-107).

## Shared outcomes and limits

After 1.0.0, [personal notes (MIR-20)](standalone.md#personal-notes) and optional [links between notes (MIR-52)](standalone.md#linked-notes) work across areas. A [personal annotation (MIR-51)](standalone.md#personal-annotations) can belong to a spell on my sheet or to the rule itself.

[Session mode](b-session-mode.md#online-play) and the sheet use the same character. A player can return to play after a correction or advancement. Session mode covers health and conditions (MIR-1 and MIR-2), continuity and corrections (MIR-7 and MIR-8), [spending slots (MIR-9), using limited resources (MIR-57) and resting (MIR-58)](b-session-mode.md#spending-resources-and-resting), consuming items (MIR-10) and [using items freely (MIR-79)](b-session-mode.md#playing-a-turn). [Offline play (MIR-11)](b-session-mode.md#offline-play-after-100) and [controlling creatures during play](../concepts/session-mode.md#playing-more-than-one-form-or-creature) also belong to session mode.

When I follow a bonus to its source in MIR-4, I can [read the rule (MIR-90)](d-compendium-usage.md#reading-a-rule) with its edition and citation. I can also [compare terms (MIR-54) or investigate supporting evidence (MIR-55)](d-compendium-usage.md#understanding-terms-sources-and-differences). Choosing which rules apply to my character stays with MIR-17.

[Open concept questions](../concepts/character-management.md#questions-at-the-boundaries) cover campaign entry, visibility, shared homebrew and recovery across an account. Campaign exit, transfers between campaigns, estate or vehicle management, arbitrary transformation mechanics and coordinated reversals across characters have no feature here.
