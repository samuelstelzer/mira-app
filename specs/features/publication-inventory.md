# Publication inventory

[Publication inventory (MIR-121)](../../docs/features/c-compendium-authoring.md#sources-and-coverage) lets the editor ask Codex what belongs to a publication or part of it and where each piece can be found. A useful inventory can exist before a single passage has been transcribed. Follow the [authoring concept](../../docs/concepts/compendium-authoring.md#starting-with-a-publication) and [shared editorial checks](source-assessment.md#shared-editorial-checks).

## Bound the work

- **R01** Start with a [source assessment (MIR-116)](source-assessment.md) supporting the intended inventory facts. Select one publication version and one language. Record the whole publication or a bounded part, such as one spell, with its containing section and recognizable start and end. If the boundary is unclear, record the question and leave that part open.
- **R02** Keep only permitted identification, structure and location information. Use an editorial locator where a heading cannot be copied. An inventory decision confers no right to take wording.
- **R03** Preserve publication order and nesting. Locate chapters, rules, tables, explanations, examples and footnotes in context. Record the applicable page or range, section or another precise locator for unpaginated material. A shared page alone cannot distinguish adjacent passages.

## Identify the parts

- **R04** Give each independently consulted or cited item a stable identity within its publication version and language. Distinguish repeated headings by their context and location. Changing a label or display order preserves the item's identity. Names, list positions and page numbers alone are insufficient.
- **R05** Keep dependent parts with their owner, in order, and make their presence checkable. A scaling paragraph belongs to its spell. Keep a table's captions, units, conditions and footnotes connected to the rows or values they qualify. Give a paragraph or row its own identity only if used independently.
- **R06** If several passages point to an independently consulted rule, identify its own location once. Preserve mentions in their original context. The inventory need not resolve all rule references or group entries by variant.

## Check the selected range

- **R07** Compare the inventory with the selected source range. Record which parts were examined, what remains unexamined and which expected parts have missing, ambiguous or restricted details. Identify the reason and location of each gap as precisely as the evidence permits. Absence of a record proves nothing about the publication.
- **R08** Mark a range complete only after comparing it with the source and locating all expected parts. Report the state of the whole publication separately. A complete bounded item satisfies the inventory prerequisite for [source texts (MIR-122)](source-texts.md) even when the rest is open. Missing transcription, a second language or unavailable wording does not reduce inventory completeness.
- **R09** Automatically reject duplicate identities, missing or cyclic containment, ambiguous ordering within a parent, orphaned parts and links to a different publication version or language. Flag a range claimed complete despite a known structural gap. Editorial comparison with the source is required to discover omissions unknown to the inventory.
- **R10** When extending an overlapping range, reuse identified items, retain earlier checks and flag conflicting locations for review. Resolve a gap against the source and recheck the affected range. A repeated request for the same range must not duplicate entries or silently overwrite a reviewed finding.

## Acceptance criteria

Use the [synthetic Field Guide](source-assessment.md#acceptance-criteria). The English spell begins on page 8. Its scaling paragraph and table with a qualifying footnote continue on page 9 before the next spell.

- **AK01 · One spell** Inventory just this spell. Retrieve its chapter, span, ordered parts and exact end before its neighbor. Report the spell complete and the wider publication open with no transcription or German inventory.
- **AK02 · Uncertain end** Withhold page 9. Record the missing continuation and block a complete claim for the spell. Restore the page, locate the table and note, then close just the spell without assigning a new identity.
- **AK03 · Repeated title** Inventory two sections named _Example_ in different chapters. Resolve each to its own location. Extend the first range to the chapter and repeat it. The spell occurs once and retains its identity.
- **AK04 · Dependent parts** Keep scaling with the spell and a qualifying note with its table. Give a separate rule consulted by two spells one independent identity. Removing the table while leaving its note attached to the missing owner fails the check.
- **AK05 · Crossed records** Attach the English spell to a German chapter, then separately create a parent cycle or duplicate its identity. Each check identifies the offending relationship or item. Correcting it allows rechecking without changing the other language.
- **AK06 · Restricted wording** Allow structural facts alone. Complete the permitted inventory with locators and no copied text. A request to transcribe still needs its own assessment and approval.

## Boundaries

The inventory describes expected material in one source. [Language alignment (MIR-123), concepts and variants (MIR-124) and rule references (MIR-126)](../../docs/features/c-compendium-authoring.md#sources-and-coverage) can follow independently. [Coverage assessment (MIR-128)](../../docs/features/c-compendium-authoring.md#review-and-maintenance) compares that expectation with editorial and application support.
