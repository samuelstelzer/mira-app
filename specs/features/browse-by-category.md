# Browse by category

[Browse by category (MIR-53)](../../docs/features/d-compendium-usage.md#reading-a-rule) lets a reader explore published rules without knowing a name or choosing a book. In the [research journey (MIR-D)](../../docs/concepts/compendium-usage.md#research-between-games), a DM opens Spells, finds `Segnen`, checks its material requirement and resumes browsing at the same place.

## Explore a category

- **B01** Offer a catalogue of supported kinds of entry, such as spells, in the [combined compendium overview (SU4)](compendium-search.md). One category with a small collection is sufficient. Show the scope of the available material so that a partial list cannot imply complete coverage.
- **B02** Selecting a category lists all accessible published entries of that kind across publications. Require no query, publication selection or character. Make every entry reachable even when the list extends beyond the first screen.
- **B03** Order groups alphabetically by displayed name in the interface language. For a group with different names, use the alphabetically first displayed name for placement and show each name with its variant. Use the other language with a visible language label when necessary. Keep ties in a stable order and retain the selected identity when labels change.
- **B04** Distinguish loading, a successfully loaded empty catalogue, a category with no available entries and a failed request. Keep the route back to the categories available from an empty or failed list. Retry the failed request in place.
- **B05** Back from browsing a category restores the category overview at the original choice. With an active name query, [switching categories](compendium-search.md#overview-and-results) preserves the query. Choosing another category replaces the contents and clears the previous selection.

## Reading from either list

These rules apply independently to the catalogue and to [name search (MIR-92)](name-search.md). Each can open the same published detail with the other feature absent.

- **R01** Start without selecting a character, campaign or play session. Use only material available to this reader for this purpose under the [source policy](../../docs/operations.md#rules-and-sources). Apply the same access limits to names, results, related variants and direct links. A previously open sheet supplies no private content or rule preferences.
- **R02** Show one group per [rule concept](../../docs/glossary.md#rules-and-content). Within it, let the reader open each listed variant directly, without preselecting an edition. Show a shared name once. Keep distinct names visible even when the variants belong together. Group only explicitly related variants. A shared spelling, edition or publication never suffices. Translations, citations and corrections of a variant do not create extra choices.
- **R03** Make the published name, category and applicable edition clear before opening. Use distinguishing information such as a variant label or source when an edition alone is ambiguous. Open the exact selected variant by its [stable identity](../domains/compendium.md#source-identity). A list can include a rule known only by name and citation.
- **R04** Start with the unmodified publication. Apply [ordinary reading and attribution (MIR-90, R06–R10)](lookup-from-the-sheet.md#read-the-rule-and-identify-its-sources). For a [spell](lookup-from-the-sheet.md#spell-example), show published properties and evidence. Omit grants, personal values, campaign overrides and play actions. Reading never changes selections or game state.
- **R05** Allow switching to explicitly related, accessible variants even if their names differ. Apply [reading language rules (MIR-90, R17–R20)](lookup-from-the-sheet.md#change-the-reading-language). Start each new detail from a list in the interface language. A language change stays within the selected variant and leaves the list language unchanged.
- **R06** Apply [gap and failure rules (MIR-90, R29–R34)](lookup-from-the-sheet.md#handle-gaps-and-failures). Preserve known values, label gaps at the affected property and distinguish a broken required reference from missing editorial content. On a failed switch keep the last valid detail identifiable and readable, with retry. Never substitute a different variant.

### Return to the starting point

- **R07** Give each variant a direct URL. Opening a detail and switching variants each add a history step. Changing reading language adds none. Back restores the preceding variant and reading position with the chosen reading language. Provide a visible back control on mobile.
- **R08** From any depth allow direct return to the original list history entry. Forward can revisit skipped details. Both return paths restore the category and query when present, list order, selection, scroll position and focus at the original choice. If that choice is no longer available, explain the change and focus the list without selecting a substitute.
- **R09** A fresh link without a previous list opens the identified published variant and offers a way back to the compendium entry point for that path. It needs no invented query, previous character or access to the other feature. If the target is unavailable, give a safe way out without disclosing inaccessible data.

## Acceptance criteria

Use synthetic or permitted material. Run the catalogue cases without name search, a selected character or an active session.

- **AK01 · Discovery** Open Spells with two publications and a second supported category. Reach spells from both publications without typing. Exclude entries belonging only to the other category. Return and select that category. Repeat with just Spells available.
- **AK02 · Names** In German, check alphabetical placement of `Segnen` and a labelled English-only name. Switch the interface to English and locate the same variant under `Bless`.
- **AK03 · Identity** Give the 2014 and 2024 variants of `Segnen` one shared heading with two direct choices and no default. Two citations for 2014 still yield one 2014 choice. An unrelated 2024 spell of the same name appears separately with its own source. Open all three targets and verify that only the related pair offers a switch. Repeat with different names for the pair and verify that both names remain visible in one group.
- **AK04 · Published detail** With a previously viewed character whose campaign waives a requirement, open the 2014 spell independently. See the published requirement, source and origin of any editorial conclusion. Switch to 2024 and verify its own requirement. Neither view shows the waiver, personal costs or actions. The character is unchanged.
- **AK05 · Partial information** Open a name with only a citation. In another spell, keep a known material visible when its minimum value is unknown. Distinguish that uncertainty from confirmed absence, disputed information and restricted wording. An English-only description leaves a German name intact.
- **AK06 · Return** Open a choice below the fold, switch reading language and variant, then go Back twice. Check the preceding detail and the original list in order. Repeat using direct return and Forward. Verify focus, position and language. Open a fresh link separately and return without a prior list.
- **AK07 · Recovery** Exercise empty catalogue, empty category and failed load separately. Retry the same category after reconnecting. Interrupt a variant switch and retry from the still readable detail. A missing required target reports an integrity error even when another edition exists.
- **AK08 · Access** Exclude an inaccessible entry from the list, related variants and direct reading. Losing access before return restores a usable list without the old selection.
- **AK09 · Accessibility** Browse, choose and return at 320 and 1280 px in both languages and themes. Check touch, keyboard, visible focus, distinguishable choice labels and long names without clipping.

## Boundaries

[Publication navigation (MIR-91), property filters and sorting (MIR-93), reference traversal (MIR-95) and side-by-side comparison (MIR-96 and MIR-97)](../../docs/features/d-compendium-usage.md) are separate. Fixed alphabetical order needs no sorting controls. This online journey adds no editorial tools, offline catalogue, delivery order or release commitment.
