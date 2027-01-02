# D · Compendium usage

[MIR-D](../epics.md#d--compendium-usage) helps players and DMs [look up rules](../vision.md#remembering-the-game-together) during preparation or play. The [concept](../concepts/compendium-usage.md) follows a player at the table and a DM researching a question between games.

## Proposed feature boundaries

Each online outcome can stand on its own with a useful subset of the rules. These proposals imply no delivery order or commitment to [1.0.0](../development/releases.md#accepting-100).

### Reading a rule

| Feature                                                           | Name                  | Player outcome and boundary                                                                                                                                                            |
| ----------------------------------------------------------------- | --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [MIR-90](../../planning/Features/MIR-90-lookup-from-the-sheet.md) | Lookup from the sheet | Open the rule that applies to a spell, item, trait or other entry on my character. Retrace my steps or return directly to where I left the sheet. No session or catalogue is required. |
| [MIR-53](../../planning/Features/MIR-53-browse-by-category.md)    | Browse by category    | Explore spells, conditions or another category across publications and read an entry without a character, session or search.                                                           |
| [MIR-91](../../planning/Features/MIR-91-read-a-publication.md)    | Read a publication    | Follow a publication's own structure and read sections and tables in context without needing a category list.                                                                          |

The [lookup specification (MIR-90)](../../specs/features/lookup-from-the-sheet.md) covers the [journey from the sheet and back](../concepts/compendium-usage.md#back-to-the-table) with one supported kind of entry. The [shared detail view](../concepts/compendium-usage.md#reading-the-same-entry-from-different-places) shows the applicable rule, any house rule exception and relevant gaps. Switching languages or inspecting another variant preserves the character’s choices.

The [category browsing specification (MIR-53)](../../specs/features/browse-by-category.md) groups related variants across publications and lets readers choose each one directly. Its [reading and return rules](../../specs/features/browse-by-category.md#reading-from-either-list) also apply to name search. The [combined compendium overview (SU4)](../../specs/features/compendium-search.md) lets readers start with either a name or a category and combine both in one list. Each path still works independently.

Ordinary reading includes the edition, publication, available [citation](../../specs/domains/compendium.md#editorial-content) and [the origin of individual claims](../concepts/compendium-usage.md#how-do-we-know) (REQ-011). MIR-55 lets readers examine the evidence and reasoning in depth.

### Finding and following rules

| Feature                                                         | Name                | Player outcome and boundary                                                                                                                                                                                         |
| --------------------------------------------------------------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [MIR-92](../../planning/Features/MIR-92-name-search.md)         | Name search         | Find an entry by its German, English, alternative or historical name. Searching for `Bless` can lead to `Segnen`.                                                                                                   |
| [MIR-93](../../planning/Features/MIR-93-filters-and-sorting.md) | Filters and sorting | Narrow or order any available set of entries by properties such as spell level. Distinguish an unknown property from a confirmed absence.                                                                           |
| [MIR-94](../../planning/Features/MIR-94-full-text-search.md)    | Full-text search    | Find a passage or mention by its wording and read it in context, even when I do not know the entry's name.                                                                                                          |
| [MIR-95](../../planning/Features/MIR-95-rule-references.md)     | Rule references     | Follow a reference from one rule to another, such as from `Bless` to concentration. General references favour the applicable rule in play and the source edition within a publication. Explicit targets stay fixed. |

The [name search specification (MIR-92)](../../specs/features/name-search.md) covers matching as the reader types across both languages. Whole names come first. Only variants with a matching name appear in the results.

### Understanding terms, sources and differences

| Feature                                                              | Name                     | Player outcome and boundary                                                                                                                                                  |
| -------------------------------------------------------------------- | ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [MIR-54](../../planning/Features/MIR-54-bilingual-terms.md)          | Bilingual terms          | Check the German or English equivalent where a term appears on the sheet, in play or in a rule, without opening the full entry or changing the interface language (REQ-010). |
| [MIR-55](../../planning/Features/MIR-55-check-supporting-sources.md) | Check supporting sources | Inspect the passages and official clarifications behind a claim. Follow the reasoning that connects several rules to a conclusion.                                           |
| [MIR-96](../../planning/Features/MIR-96-compare-variants.md)         | Compare variants         | Compare available variants side by side, for example the material requirements of `Bless` in 2014 and 2024.                                                                  |
| [MIR-97](../../planning/Features/MIR-97-compare-languages.md)        | Compare languages        | Compare German and English wording of the same variant side by side. Recognise an editorial translation where one is used.                                                   |

## Proposed offline lookup after 1.0.0

[Mira 1.0.0 requires a connection](../product.md#connectivity). During an interruption, [MIR-6](a-character-management.md#read-only-sheet) keeps the open sheet readable. This does not guarantee access to another rule.

[MIR-56](../../planning/Features/MIR-56-offline-rule-lookup.md) Look up any rule I have access to on my device without a connection, even with no character loaded. A partial catalogue and a single way to find entries can already be useful. [MIR-11](b-session-mode.md#offline-play-after-100) covers the rules needed to play a loaded character. [MIR-33](a-character-management.md#long-term-vision--exploring-and-preparing) covers editing with available material.

## Shared outcomes and limits

The [character sheet](a-character-management.md#read-only-sheet) preserves my place (MIR-3) and explains how a rule affects my character (MIR-4). [Choosing rules (MIR-17)](a-character-management.md#first-release--getting-a-character-ready) and [preparing spells (MIR-23)](a-character-management.md#first-release--preparing-for-play-and-keeping-a-record) stay with character management. [Session mode](b-session-mode.md#online-play) tracks and explains active conditions (MIR-2). [Acting from a detail (MIR-67)](b-session-mode.md#playing-from-a-phone) and [casting a spell (MIR-76)](b-session-mode.md#playing-a-turn) are independent of reading the rule.

I can [annotate a rule privately (MIR-51)](standalone.md#personal-annotations) or [bookmark it for later (MIR-98)](standalone.md#personal-bookmarks). Both are optional additions to rule lookup.

[Compendium authoring](../epics.md#c--compendium-authoring) covers how editors prepare the rule collection. The [domain specification](../../specs/domains/compendium.md) defines how Mira stores and resolves entries. These proposals leave campaign lore, private DM knowledge and a [full wiki](../product.md#beyond-the-mvp) for separate consideration.
