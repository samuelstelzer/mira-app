# Source texts

[Source texts (MIR-122)](../../docs/features/c-compendium-authoring.md#sources-and-coverage) lets the editor use Codex to preserve and verify the wording of a bounded passage in one language. The result can be reopened with its evidence and read in the order of the source. Follow the [authoring concept](../../docs/concepts/compendium-authoring.md#starting-with-a-publication) and [shared editorial checks](source-assessment.md#shared-editorial-checks).

## Check before copying

- **R01** Select a complete [inventory range (MIR-121)](publication-inventory.md#check-the-selected-range) in one publication version and language. Identify the expected parts, their locations and any context required to understand them. A complete inventory of the book is unnecessary.
- **R02** Check the [assessment and excerpt approval (MIR-116)](source-assessment.md#decide-each-use-separately) for the exact material and intended use before storing wording, including drafts. Respect attribution and change notices. Block an unapproved, restricted or unresolved part and give the reason and permitted locator without copying it. If an independently usable, fully covered range remains, it can proceed on its own.
- **R03** Retain a trace from each captured part to its inventory item, publication, version, language and precise location. Share a citation where it covers the whole passage. Keep more specific evidence where location, origin or applicable corrections differ. Preserve the information needed for [localized citations](../domains/compendium.md#editorial-content).

## Preserve wording in context

- **R04** Preserve headings, paragraphs, lists, meaningful emphasis, examples, references, exceptions and scaling in reading order. Joining a line broken by pagination is acceptable when the wording and meaning are unchanged. Record editorial transformations. Keep paraphrases, translations, interpretations and corrections distinct from the original wording.
- **R05** Preserve table captions, row and column headings, units, values, conditions and footnote associations. Keep a note with what it qualifies even across a page break. Do not present an isolated value as unconditional.
- **R06** Keep each official language version independent. Missing German material leaves the English text intact and the German state open. Never manufacture a name, copy across languages, borrow a neighboring version or silently harmonize a discrepancy.
- **R07** If the source is illegible or extraction is uncertain, identify the affected span, reason and evidence needed. Keep reliable portions distinguishable from gaps. Never guess a value or treat unreadable wording as a confirmed absence.

## Verify and resume

- **R08** Automatically check the source, approval, inventory links, expected parts and order, required credits, change records and recorded review. Reject duplicate or mismatched assignments. Permit a partial record with explicit gaps. Reject a completion claim with missing parts, detached qualifications or unresolved gaps. Report the affected part so the editor can correct it.
- **R09** Compare the captured text and structure against the source before marking the selected range verified. Record the review against the material checked. A successful structural check alone cannot verify a number or a negation. A changed passage or changed basis needs a fresh check before it can count as verified.
- **R10** Reopening a range shows verified portions, outstanding checks and gaps with reasons. Resume at the affected part without duplicating text or losing unaffected findings. If permission becomes uncertain, block further use and flag the affected material for review. A prior check does not override current restrictions.
- **R11** Report completion only for the checked range and language. An editorial work package may close with documented gaps while its text remains incomplete. Neither outcome changes [rule packages](../../docs/adr/0027-packages.md), installed definitions or character selections.

## Acceptance criteria

Use the [synthetic Field Guide](source-assessment.md#acceptance-criteria) with the [inventoried English spell](publication-inventory.md#acceptance-criteria). Its table gives a duration of 3 rounds with a footnote limiting that duration to indoor use. Simulated terms require credit.

- **AK01 · One approval** Approve the entire English spell once. Capture both pages, including the scaling paragraph, table and footnote. Verify their order, location, attribution and wording. Reopen in a fresh session and trace the duration and condition back to the table. The German text and the rest of the book remain open.
- **AK02 · Overrun** Request the next spell on the same page or a passage from another version. Report the unmatched scope before copying either. The first spell remains verified.
- **AK03 · Incomplete context** Withhold approval for the footnote. Store no wording from it. Identify the restriction and prevent the table and spell being marked complete. Extend approval, supply the note and verify its association before closing the gap.
- **AK04 · Unreadable value** Make the number illegible. Record an unresolved value and keep the legible material. Retry with a clear copy of the same version. Verify 3 rounds once, keeping the condition and prior checked paragraphs.
- **AK05 · Structurally valid error** Change 3 to 8 without changing the table structure. The previous review no longer covers the edit. Comparison with the source reveals the error. Correct and recheck it before reporting the text verified.
- **AK06 · Invalid evidence** Separately remove required credit, detach a footnote or assign a German location to the English text. Each check identifies the defect and prevents verification. Repairing the record allows review again.
- **AK07 · Editorial isolation** Compare the package built before and after the editorial exercise with unchanged package inputs. Expect identical bytes. An English-only editorial record requires no placeholder German entry.

## Boundaries

A checked transcription can precede [language alignment, variant assignment or editorial translation](../../docs/features/c-compendium-authoring.md#sources-and-coverage). [Structured properties and executable effects](../../docs/features/c-compendium-authoring.md#deeper-understanding) require separate work. [Selection and publication](../../docs/features/c-compendium-authoring.md#preparing-material-for-mira) decide what reaches a rule package.
