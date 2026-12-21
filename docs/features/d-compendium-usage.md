# D · Compendium usage

[Epic D](../epics.md#d--compendium-usage) helps players and DMs [look up rules](../vision.md#remembering-the-game-together) during preparation or play. A player checks the material component of `Bless` on their sheet. A DM browses spells without opening a character. Both read the same entry when they choose the same variant.

## Proposed feature boundaries

Each online outcome can stand on its own with a useful subset of the rules. These proposals imply no delivery order or commitment to [1.0.0](../development/releases.md#accepting-100).

### Reading a rule

| Feature  | Name                  | Player outcome and boundary                                                                                                                                                            |
| -------- | --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **F090** | Lookup from the sheet | Open the rule that applies to a spell, item, trait or other entry on my character. Retrace my steps or return directly to where I left the sheet. No session or catalogue is required. |
| **F053** | Browse by category    | Explore spells, conditions or another category across publications and read an entry without a character, session or search.                                                           |
| **F091** | Read a publication    | Follow a publication's own structure and read sections and tables in context without needing a category list.                                                                          |

F090 alone can answer a question at the table, even if only one kind of entry is available. For example, I open `Segnen` from my filtered list of prepared spells. My character uses the 2014 variant even though our group uses the 2024 general rules. I see the applicable material requirement alongside my preparation details. If a house rule changes it, the exception is clear and I can still read the published rule.

The shared detail view shows available names, properties, edition, publication and [citation](../../specs/domains/compendium.md#editorial-content) (REQ-011). I can distinguish original wording, official and editorial translations, and summaries.

As I read, I can tell whether a claim comes directly from the published rule, from an official clarification or from an editorial conclusion drawn from several rules. For example, the 2024 text of `Bless` specifies the minimum value of the holy symbol. Whether casting consumes it follows from reading the spell together with the general material component rules. I can use F055 to check that reasoning.

If Mira lacks information about a material component, I can see the gap and handle the requirement manually. A missing value does not mean the spell needs no materials.

I can switch between available languages and variants. Changing language keeps my character details. When I read another variant, I can still identify my own, and only my own shows personal values and actions. Reading never changes my selection. I can return straight to the same spell, filters and position in the list.

### Finding and following rules

| Feature  | Name                | Player outcome and boundary                                                                                                                                                                                         |
| -------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **F092** | Name search         | Find an entry by its German, English, alternative or historical name. Searching for `Bless` can lead to `Segnen`.                                                                                                   |
| **F093** | Filters and sorting | Narrow or order any available set of entries by properties such as spell level. Distinguish an unknown property from a confirmed absence.                                                                           |
| **F094** | Full-text search    | Find a passage or mention by its wording and read it in context, even when I do not know the entry's name.                                                                                                          |
| **F095** | Rule references     | Follow a reference from one rule to another, such as from `Bless` to concentration. General references favour the applicable rule in play and the source edition within a publication. Explicit targets stay fixed. |

### Understanding terms, sources and differences

| Feature  | Name                     | Player outcome and boundary                                                                                                                                                  |
| -------- | ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **F054** | Bilingual terms          | Check the German or English equivalent where a term appears on the sheet, in play or in a rule, without opening the full entry or changing the interface language (REQ-010). |
| **F055** | Check supporting sources | Inspect the passages and official clarifications behind a claim. Follow the reasoning that connects several rules to a conclusion.                                           |
| **F096** | Compare variants         | Compare available variants side by side, for example the material requirements of `Bless` in 2014 and 2024.                                                                  |
| **F097** | Compare languages        | Compare German and English wording of the same variant side by side. Recognise an editorial translation where one is used.                                                   |

## Proposed offline lookup after 1.0.0

[Mira 1.0.0 requires a connection](../product.md#connectivity). During an interruption, [F006](a-character-management.md#read-only-sheet) keeps the open sheet readable. This does not guarantee access to another rule.

**F056** Look up any rule I have access to on my device without a connection, even with no character loaded. A partial catalogue and a single way to find entries can already be useful. [F011](b-session-mode.md#offline-play-after-100) covers the rules needed to play a loaded character. [F033](a-character-management.md#long-term-vision--exploring-and-preparing) covers editing with available material.

## Shared outcomes and limits

The [character sheet](a-character-management.md#read-only-sheet) preserves my place (F003) and explains how a rule affects my character (F004). [Choosing rules (F017)](a-character-management.md#first-release--getting-a-character-ready) and [preparing spells (F023)](a-character-management.md#first-release--preparing-for-play-and-keeping-a-record) stay with character management. [Session mode](b-session-mode.md#online-play) tracks and explains active conditions (F002). [Acting from a detail (F067)](b-session-mode.md#playing-from-a-phone) and [casting a spell (F076)](b-session-mode.md#playing-a-turn) are independent of reading the rule.

I can [annotate a rule privately (F051)](standalone.md#personal-annotations) or [bookmark it for later (F098)](standalone.md#personal-bookmarks). Both are optional additions to rule lookup.

[Compendium authoring](../epics.md#c--compendium-authoring) covers how editors prepare the rule collection. The [domain specification](../../specs/domains/compendium.md) defines how Mira stores and resolves entries. These proposals leave campaign lore, private DM knowledge and a [full wiki](../product.md#beyond-the-mvp) for separate consideration.
