# A · Character management

[Epic A](../epics.md#a--character-management) follows a player from a first draft or paper sheet to a personal chronicle. The [concept](../concepts/character-management.md) describes the experience. Each feature counts once, according to its main outcome.

| Scope               | Features | What it covers                                                                                                                                                                                  |
| ------------------- | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| First release (v1)  | 16       | [Read the sheet](#read-only-sheet), [enter one character](#first-release--getting-a-character-ready) and [prepare for play](#first-release--preparing-for-play-and-keeping-a-record).           |
| Backlog             | 16       | [Manage and develop characters](#after-100--editing-and-progression), [recover them](#backup-and-recovery-after-100) and [print or share a snapshot](#printing-and-sharing-after-100).          |
| Long-term vision    | 13       | [Explore choices and prepare between games](#long-term-vision--exploring-and-preparing), [play together and revisit a character’s story](#long-term-vision--playing-together-and-looking-back). |
| Optional extensions | 6        | [Experiment, explore future paths and customise the sheet](#optional-extensions).                                                                                                               |

For example, opening a character (F006) counts towards v1 even though live updates across devices come later. Only explicitly agreed priorities are shown. The backlog has no fixed delivery order or release date.

[Mira 1.0.0 runs online](../product.md#connectivity). The open sheet stays readable during an interruption (F006). Reopening it offline and making changes without a connection belong to [later capabilities](../epics.md#offline-use-after-100).

## Read-only sheet

| Feature  | Player outcome                                                                                                                                            | Source                                                  |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| **F003** | Follow linked details and return directly or step by step with my place, filters and search intact.                                                       | [Sheet navigation](../../specs/features/sheet.md)       |
| **F004** | Trace calculated values to their components and sources. Comparing attacks and explaining inactive or conditional effects belong to the long-term vision. | [Training and actions](../../specs/features/actions.md) |
| **F005** | Read a compact profile with the information supplied through F019. Empty optional fields stay out of view.                                                | [Profile](../../specs/features/profile.md)              |
| **F006** | Open my character after sign-in, retry or refresh manually and see current data again when returning to the app or reconnecting.                          | [Read contract](../../specs/features/read.md)           |

Keep useful views already available. The [full sheet specifications](../../specs/README.md#player-goals) describe the long-term experience. New views for deferred features can follow those features, including structured relationships, notes, containers and load. Completing every read-only journey is outside the [1.0.0 acceptance criteria](../development/releases.md#accepting-100).

## Feature boundaries

One character per player is sufficient for 1.0.0. The four reading journeys above and the two groups below describe the required scope. The linked specifications also cover later additions.

### First release · Getting a character ready

Players [enter an existing character](../concepts/character-management.md#bringing-an-existing-character-or-creating-a-new-one) at any level through ordinary editing. They can leave earlier choices unknown. Neither a campaign nor a dedicated transfer assistant is required.

| Feature  | Name                | Player outcome and boundary                                                                                                                                             |
| -------- | ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **F016** | Character editing   | Enter scores, origin, training, classes and levels with rule guidance. See dependent changes, including lost abilities, and keep corrections distinct from advancement. |
| **F017** | Rule selection      | Choose a preferred rule version for new selections and make individual exceptions across 2014 and 2024 material.                                                        |
| **F099** | Abilities and feats | Receive known grants from species, background, class and level automatically. Make choices and add or correct abilities, feats and blessings.                           |
| **F100** | Known spells        | Manage learned spells and class lists alongside automatic grants. Keep the sources, costs, prerequisites and casting abilities of the same spell distinct.              |
| **F101** | Individual values   | Override a total or add a positive or negative modifier. Optionally explain its source while retaining the original calculation.                                        |
| **F019** | Profile editing     | Record a name, optionally add age, gender, pronouns and alignment, and use free text for appearance, history and relationships.                                         |

For F099 and F100, I can record a missing ability or spell with what I know about its use, range, duration, cost and available uses. Mira can track supported properties even when the full definition is missing. Changing the mechanics of an existing ability or spell comes later (F113). I can see issues where I edit or inspect a value and recognise deliberate exceptions.

### First release · Preparing for play and keeping a record

New characters start with full resources. Use the ordinary [session actions](b-session-mode.md#online-play) to reflect prior expenditure. The sheet explains current values and their sources. Reviewing past edits comes later (F025).

| Feature  | Name               | Player outcome and boundary                                                                                                                       |
| -------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| **F021** | Possessions        | Receive, give away, categorise, search and sort items. Manage stacks and individual copies, including unidentified items with unknown properties. |
| **F103** | Individual items   | Give one item supported bonuses, passive effects, spells, actions or charges. Handle unusual conditions manually.                                 |
| **F104** | Money              | Track five coin denominations separately, add or subtract amounts and see the total value in gold.                                                |
| **F022** | Equipment          | Equip or attune an item, see its effects and track attunement slots. Review known conflicts and allow deliberate exceptions.                      |
| **F023** | Spell preparation  | Prepare spells with source-specific limits, permanent grants and warnings about excess selections. Allow individual exceptions.                   |
| **F024** | Personal resources | Use built-in resources or configure named counters with current and maximum uses, short or long rest recovery and links to abilities or items.    |

[Session mode](b-session-mode.md#online-play) covers spending resources, using items and resting. Custom shared pools, dynamic limits and unusual recovery rules belong to the longer-term vision. Built-in resources can already follow their own rules.

### After 1.0.0 · Editing and progression

| Feature  | Name                            | Player outcome and boundary                                                                                                                                                           |
| -------- | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **F012** | Character selection             | Switch between several characters and identify them by name, class and level (medium to high priority). Archiving, unarchiving and reopening the last character have medium priority. |
| **F013** | Independent copy                | Keep an independent variant of my current character and compare the two manually. Medium priority.                                                                                    |
| **F014** | Guided paper transfer           | Work through an existing sheet by section, match entries, see gaps and compare recorded values with calculations. Pause and resume with my progress intact. High priority.            |
| **F015** | Guided creation                 | Create a character at level one or a higher level. Resume a draft, check prerequisites and see what my choices change. Medium priority.                                               |
| **F018** | Next level                      | Add a level with guidance on the choices it brings. High priority. Longer term, preview and compare class, multiclass and hit point options before committing.                        |
| **F025** | Change history                  | See previous values, changes and reasons across evenings. Follow a change back to the [action that caused it (F061)](b-session-mode.md#following-an-evening).                         |
| **F102** | Personal rule settings          | Adjust known parameters such as attunement slots. Configuring all supported rules is a longer-term goal.                                                                              |
| **F105** | Containers and load             | Organise belongings in containers and understand carried weight and capacity. F034 extends this to belongings kept elsewhere.                                                         |
| **F107** | Current game state              | Set current health, remaining uses, conditions and active effects directly, without inventing actions. High priority.                                                                 |
| **F108** | Character review                | Review known conflicts, missing information and outstanding choices across the sheet. Longer term, explore explanations and suggested corrections.                                    |
| **F112** | Missing character options       | Supply basic properties for an unavailable class, subclass, species or background. Low priority.                                                                                      |
| **F113** | Individual abilities and spells | Change supported properties for one character, such as the damage type of a known spell. Low to medium priority.                                                                      |

[Guided transfer and creation](../concepts/character-management.md#guided-transfer-and-creation) start from different information. Ordinary editing (F016) already covers manual entry at any level. Guided transfer (F014) preserves gaps in the original. Reconstructing earlier choices (F029) belongs to the vision. Guided creation (F015) helps me choose ability scores, species, background, classes, feats, spells, equipment and money. Comparing alternatives in depth belongs to the vision.

Expanding the profile (F005) to show the usual structured profile and illustrations has medium priority. Live updates across devices (F006) and exchanging coins or settling purchases against inventory (F104) have low priority.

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

Players could compare actions and explore synergies (F004), inspect details side by side and search the sheet (F003). Later refinements could include reusable rule selections (F017), richer modifiers (F101) and previews of changes to the character (F016).

A player could identify items against the compendium (F021), configure conditional effects (F103), compare equipment (F022) and use custom currencies with a transaction history (F104). Guidance could cover future abilities (F099), learning spells (F100) and preparing for another day (F023).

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

Possible additions include extracting entries from a photo or PDF during guided transfer (F014), comparing dated character states (F025) and reconciling a whole paper game state at once (F107).

## Shared outcomes and limits

After 1.0.0, [personal notes (F020)](standalone.md#personal-notes) and optional [links between notes (F052)](standalone.md#linked-notes) work across areas. A [personal annotation (F051)](standalone.md#personal-annotations) can belong to a spell on my sheet or to the rule itself.

[Session mode](b-session-mode.md#online-play) and the sheet use the same character. A player can return to play after a correction or advancement. Session mode covers health and conditions (F001 and F002), continuity and corrections (F007 and F008), [spending resources and resting (F009)](b-session-mode.md#spending-resources-and-resting), consuming items (F010) and [activating reusable items (F079)](b-session-mode.md#playing-a-turn). [Offline play (F011)](b-session-mode.md#offline-play-after-100) and [controlling creatures during play](../concepts/session-mode.md#playing-more-than-one-form-or-creature) also belong to session mode.

When I follow a bonus to its source in F004, I can [read the rule (F090)](d-compendium-usage.md#reading-a-rule) with its edition and citation. I can also [compare terms (F054) or investigate supporting evidence (F055)](d-compendium-usage.md#understanding-terms-sources-and-differences). Choosing which rules apply to my character stays with F017.

[Open concept questions](../concepts/character-management.md#questions-at-the-boundaries) cover campaign entry, visibility, shared homebrew and recovery across an account. Campaign exit, transfers between campaigns, estate or vehicle management, arbitrary transformation mechanics and coordinated reversals across characters have no feature here.
