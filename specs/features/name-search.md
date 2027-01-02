# Name search

[Name search (MIR-92)](../../docs/features/d-compendium-usage.md#finding-and-following-rules) lets a reader find a published entry by a remembered name, even in the other language. In the [research journey (MIR-D)](../../docs/concepts/compendium-usage.md#research-between-games), typing `Bless` in the German interface leads to `Segnen` without choosing a category, opening a character or starting a session.

## Find a name

- **N01** Offer name search directly in the [compendium overview (SU4)](compendium-search.md) without requiring a category choice or a successful catalogue load. Search across all supported kinds and publications available to the reader. A small spell collection is enough. Identify the scope so a lack of matches makes no claim about rules outside it.
- **N02** Search permitted German and English names together, including documented [alternative and historical names](../../docs/glossary.md#rules-and-content). A mention in a description, a citation, an identifier or a guessed translation supplies no name.
- **N03** Preserve the reader's input. Treat an empty or whitespace-only query as no name constraint. Clearing it restores the category list if a category is active, otherwise the overview with its search prompt. Keep focus in the field.
- **N04** Show the current name in the interface language, with a labelled fallback when needed. When the matching name differs, show it alongside the current name. Identify its language and whether it is an alternative or former name. A match never changes the interface or reading language.
- **N05** Several matching names, translations or publications for the same variant produce one selectable target. Retain the reason for the match. Keep unrelated entries distinct even when their names are identical. Switching the interface language preserves the query and matching identities.
- **N06** Apply the [shared reading and return rules (R01–R09)](browse-by-category.md#reading-from-either-list) directly to the result list. Opening a match needs no intervening catalogue. Keep the query, active category and results as the return point even when the reader switches to another variant in the detail.

## Match and group results

- **N09** Update results as the reader types or edits, starting with the first non-space character. Ignore surrounding whitespace and case when comparing names. Match the entire remaining query as a contiguous part anywhere in a single name. No confirmation is required.
- **N10** Match each variant against names documented for it before grouping. Show only matching variants as direct choices under their rule concept. A former name recorded for just one variant finds only that variant. Other accessible variants remain reachable from the detail.
- **N11** Put groups with an exact whole-name match first, including matches on alternative and historical names. Within a group show exact matches before partial ones. For ties use the displayed names in alphabetical order, then a stable order for identical labels. When several names match one variant, explain the strongest match.

## Refine or recover

- **N07** Distinguish an initial prompt, a request in progress, a successful search with no matches and a failed search. With no matches, keep the query editable and offer clearing. On failure retain the query and offer retry. Never present results or errors for an earlier query as the current answer.
- **N08** Typing, correcting and clearing the query add no detail history steps. Returning from a detail restores the original result and focus without replaying keystrokes. A fresh detail link works without a previous query.

## Acceptance criteria

Run these cases with permitted or synthetic names, without a catalogue, character or play session. The alternative and former names below are synthetic.

- **AK01 · Other language** Search for `Bless` in German. See `Segnen` with its matching English name and open the German detail. Repeat with `Segnen` in English. Change the interface language while results are visible and verify the query and matched identities persist.
- **AK02 · Other names** For a spell now called `Moon Ward`, search independently for the recorded alternative `Lunar Guard` and former name `Silver Shelter`. Show the current name and explain each match. Both lead to the intended rule.
- **AK03 · Scope** Include a spell whose description mentions `Bless` but whose names do not. Exclude it and an unrelated entry with only a matching source title. A match in a second supported kind is discoverable without a category selection.
- **AK04 · Ambiguity** Give one variant multiple matching names and citations. Offer it once. Give another, unrelated variant the same name and edition. Distinguish the two by source or other identifying information and open each exact target.
- **AK05 · Empty and failed** Start with spaces, enter a name absent from the sample, then fail a request for a known name. Check the three distinct states. Retry successfully. Delay an old response until after a new search and again until after clearing. Neither response changes the current state.
- **AK06 · Return** Open a result below the fold. Change reading language, switch variants and go Back to the original variant, then to the original result. Repeat with direct return and Forward. Verify the input, order, choice, scroll position and focus. A new detail starts in the interface language.
- **AK07 · Partial content** Find a name with only a citation. Open a second result with a missing translation and a disputed property. Preserve available text and mark both gaps. Fail a switch, keep the previous detail readable and retry. Never open a substitute for an unresolved target.
- **AK08 · Access** A restricted name supplies neither a match nor an explanation for another match. An inaccessible variant is absent from results and related choices. A direct link cannot reveal it. Reading an accessible variant shows published evidence and leaves the previously open character unchanged.
- **AK09 · Accessibility** Search, inspect the matched name, choose and return at 320 and 1280 px in both languages and themes. Verify touch and keyboard use, visible focus, readable long names and accessible result or error feedback without moving focus while typing.
- **AK10 · Variant scope** Give two related variants the current name `Moon Ward` and only the older one the former name `Silver Shelter`. Searching for `Moon Ward` offers both variants together with no default. Searching for `Silver Shelter` offers only the older one with its former name identified. Open it, switch to the newer one and return directly. The original query still has just the older choice.
- **AK11 · Live matching** With `Bless` and the synthetic `A Blessing`, type `l` and continue to `less`. Both appear from the first character without submitting. Replace the input with `bLeSs` surrounded by spaces. The exact `Bless` match comes first even in German, where the displayed name is `Segnen`. Add a third spell with the exact alternative name `Bless` and verify it also precedes the partial match.

## Boundaries

[Bilingual terms in place (MIR-54), property filters and sorting (MIR-93), full-text search (MIR-94) and offline lookup (MIR-56)](../../docs/features/d-compendium-usage.md) remain separate. This specification adds no editorial workflow, automatic translation, spell correction, changes to the sheet's own list or release commitment.
