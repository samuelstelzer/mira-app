# Finding a rule in the compendium

The combined layout (SU4) gives [readers researching a rule](../../docs/concepts/compendium-usage.md#research-between-games) one place to start. [Browse by category (MIR-53)](browse-by-category.md) owns the catalogue. [Name search (MIR-92)](name-search.md) owns matching and ranking. This specification covers moving between them.

## Overview and results

- **SU4.1 · Entry** Home offers one Compendium destination, labelled `Nachschlagewerk` in German. Its description mentions both browsing and finding names. Keep the character sheet separate. Readers can use either path without a character, session or successful load of the other path.
- **SU4.2 · Overview** Place a labelled German and English name field above the categories. Each category is a distinct, focusable choice with an icon, name and available count. Use a grid on wide screens and a single column on phones. Show the scope of the available collection. Derive categories and counts from available material.
- **SU4.3 · Transition** Selecting a category or typing the first non-space character replaces the grid with a category selector and a single list. Keep the search field in place. Typing preserves focus, caret and original input. Use the same field for narrowing a category and searching across categories. The selector exposes one active choice, including an explicit all-categories option.
- **SU4.4 · Layout** At 1280 CSS px show categories and their counts to the left of the results. At 320 and 390 CSS px use a labelled selector above the results. Keep the same query, category and selected variant across width, theme and interface language changes. Use [the existing row, selection and focus treatment](compendium-presentation.md#typography-and-list-selection-cl-e). Keep the current scope and result count accessible without relying on colour.

| State        | Input after trimming | Selected category | Visible content                                        |
| ------------ | -------------------- | ----------------- | ------------------------------------------------------ |
| A · Overview | Empty                | All               | Category choices with catalogue counts                 |
| B · Browse   | Empty                | One               | Published entries in that category in catalogue order  |
| C · Find     | Nonempty             | All               | All permitted name matches in search order             |
| D · Narrow   | Nonempty             | One               | Matches of that kind in the same relative search order |

- **SU4.5 · Clear and switch** Changing category preserves the query. Choosing all removes only the category constraint. Clearing the field with its clear control or Escape removes only the query and keeps field focus. A changed query or category clears the previous result selection. With neither constraint the grid returns. Provide a visible `Zur Übersicht` / `Back to overview` action in results that clears both and returns to the originating category tile when available, otherwise to the field.

## Scope, counts and recovery

- **SU4.6 · Permissions** In A and B use catalogue permissions and catalogue detail links. In C and D use search permissions and search detail links, even when the reader started in B. Narrow the permitted matches by category. Never search locally through browse-only names or infer reading permission from a count, route change or shared identity. Preserve the existing rules for related variants, translations and sources.
- **SU4.7 · Counts** Count distinct selectable variants before grouping. Several matching names, translations or citations of one variant contribute one. With a query, derive each category count from the full permitted match set before narrowing. All categories shows the total and the results heading shows the active subset. Keep available categories with zero matches selectable. A match in a searchable category outside the catalogue remains reachable. Clearing the query in that category shows its catalogue availability and a way back to the overview. Never expose a hidden category or report an unavailable count as zero.
- **SU4.8 · Recovery** Keep a zero-result category selected. When other categories have matches, show the all-categories action with the total. If the entire query has no matches, offer clearing. Distinguish loading, empty and failed states in the affected area. Keep working controls usable and retry in place. Ignore superseded results, counts and errors, including after clearing, changing category or returning to the overview. If access to a selection changes, explain the loss without exposing restricted names or silently widening the filter.

## Links and return

- **SU4.9 · Compatibility** Preserve `#/catalogue`, supported `#/catalogue/:category` paths and `#/search`. The latter opens the name field with focus and can work without a catalogue request. A fresh category link opens B. Keep both `#/catalogue/rule/:id` and `#/rule/:id` resolvable with their original access checks. A fresh detail has a safe route back without an invented query or prior selection.
- **SU4.10 · History** Preserve the [category return](browse-by-category.md#explore-a-category) and [detail history](browse-by-category.md#return-to-the-starting-point). Restore both query and category, including the all-categories choice. Restore the original matching variant, scroll position and keyboard focus after revalidation. Typing never creates a history step per character. A change of reading language in a detail leaves list language, query and filter intact.

## Acceptance criteria

Use synthetic material. Run the existing independent browse and search cases as well as these combined journeys.

- **SC01 · Browse first** From Home open the compendium and select Spells without typing. Verify the alphabetical list, enter `Bless` in German and open `Segnen`. Return, clear the field and verify Spells remains active. Choose all and find the overview again. Repeat without a working search service.
- **SC02 · Search first** Give a spell, creature and item a searchable name containing `Fire`. Type from the first letter without submitting. Expect three matches, one in each category. Pick Items and verify one result with the other counts unchanged. Pick a category with zero matches, then recover all three without retyping. Return to the overview in one action.
- **SC03 · Unequal access** Give one variant catalogue access only, another search access only and a third neither. Exercise A–D and fresh links to both detail routes. Check counts, matching names and readable targets for each path. Verify two permitted editions count twice and repeated names of one edition count once. Repeat a name lookup with catalogue loading unavailable.
- **SC04 · Return and recovery** Open a filtered match below the fold. Switch language and variant in the detail. Test Back, direct return and Forward, including a revoked choice. Retry a failed query with the category intact. Deliver an earlier success and failure after each of a newer query, a category change and clearing. Verify no stale rows, counts or errors replace the current view.
- **SC05 · Devices and languages** Exercise both entry paths, old links, live input, the selector and return with keyboard and touch in German and English, light and dark. Switch between 1280, 390 and 320 CSS px mid-search. Check long names, visible focus, stable field placement and readable feedback without horizontal scrolling.

## Boundaries

The category selector narrows results by kind of entry only. [Property filters and sorting (MIR-93), full-text search (MIR-94) and reference traversal (MIR-95)](../../docs/features/d-compendium-usage.md#finding-and-following-rules) remain separate. This contract adds no new content, grants, offline behavior or release commitment. Example names, counts and preview controls are illustrative.
