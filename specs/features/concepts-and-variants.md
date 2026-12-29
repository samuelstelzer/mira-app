# Concepts and variants

With [Concepts and variants (MIR-124)](../../docs/features/c-compendium-authoring.md#sources-and-coverage), the editor asks Codex which rule a passage describes. Starting from a passage, the editor can recover the exact variant and its related alternatives. Starting from a variant, the editor can find the evidence for each assignment and see what remains uncertain.

In the [Bless example](../../docs/concepts/compendium-authoring.md#one-spell-two-variants-four-sources), the 2014 and 2024 spells belong to one concept. The material requirement and the wording of the bonus help distinguish them. Switching from `Bless` to `Segnen` keeps the chosen variant.

## Identify the subject

- **R01** Select a rule in a bounded [inventory item](publication-inventory.md#identify-the-parts). Identify its kind, context, applicable rules edition where known, publication, version, printing, language and precise location. Distinguish the rule being defined from a mention of another rule. Keep dependent parts such as scaling with their owner.
- **R02** Check the [source assessment](source-assessment.md#decide-each-use-separately) for the intended use of each source. Compare against the English original with applicable official corrections. Cite the material actually checked, including any [verified wording](source-texts.md#verify-and-resume) used. Permitted identification evidence can suffice without storing a transcription. Permission to record a heading or location alone establishes no equivalence.
- **R03** Give the identified rule variant a stable identity independent of language and display name. Record its membership in a rule concept explicitly. One original can establish a first variant on its own. Preserve existing identities when adding evidence, renaming or changing order. Keep each publication's inventory identities and localized citations intact.

## Decide what belongs together

**R04** Compare the role of the rule in its context, the publisher's identification of the option and its meaning, including requirements, effects, conditions and exceptions. Record the evidence on each side, relevant differences and why the decision follows. A matching title, edition, publication date, shared paragraph or handful of equal values cannot establish identity. The comparison can be made before [properties](rule-properties.md) are structured.

| Case | Finding                                                                                                      | Editorial result                                                                                                                                          |
| ---- | ------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1   | A translation or reprint describes the same option with the same governing meaning.                          | Link each occurrence to the same variant. Keep distinct locations, names and wording. Count derivative copies of one original once as evidence.           |
| D2   | A revision updates the same option, for example through an official correction that changes a number.        | Retain the variant. Identify what changed, which copies it affects and which evidence governs each revision. A later printing alone proves no correction. |
| D3   | The publisher presents a distinct version of the same rule as an alternative or edition-specific adaptation. | Give it a separate variant in the same concept. Record how to distinguish the alternatives, including within one edition.                                 |
| D4   | The evidence identifies a different rule with a similar name or effect.                                      | Keep separate concepts. No variant switch follows from the similarity.                                                                                    |
| D5   | The relationship or scope of a difference cannot be established.                                             | Leave the disputed link open. Record the candidates, reason, location and evidence needed. Never default to the newest, nearest or only known match.      |

- **R05** Decide correspondence separately from fidelity. If an official translation demonstrably refers to the same variant but predates a correction, retain the assignment and flag the discrepancy against the relevant passages. The translation cannot override the corrected original. If the discrepancy casts doubt on which option was translated, apply D5.
- **R06** Keep confirmed results usable independently. If the concept alone is known, retain that finding without assigning the passage to a variant. If the variant is established but a proposed relationship to another variant is uncertain, keep both individually identifiable without asserting the relationship. An open candidate supplies no evidence for the proposed target's properties.

## Check and resume

- **R07** Apply the [shared editorial checks](source-assessment.md#shared-editorial-checks). Reject missing or duplicate identities, broken links, mismatched source scopes, incompatible kinds and conflicting confirmed assignments for the same rule occurrence and revision. Require a traceable comparison for a confirmed relationship. A recorded uncertainty is valid. Only editorial review can establish equivalent meaning.
- **R08** On reopening, return each confirmed variant once with its distinguishing information, supporting occurrences, revisions and outstanding questions. Keep names attached to the variants they describe. Repeat a comparison without duplicating a choice or erasing an earlier decision.
- **R09** When evidence changes, identify affected decisions and withhold unsupported links until rechecked. Retain the prior reasoning where permitted. Resolve an open case by recording the new evidence and decision. Preserve independent assignments and flag dependent claims for review. Never redirect a stored selection.

## Acceptance criteria

Use the [synthetic Field Guide](source-assessment.md#acceptance-criteria). Its English _Lantern Ward_ is a 2024 spell printed in 2025. Simulate all additional publications, permissions and corrections independently.

- **AK01 · One language** Identify the spell on pages 8–9 from the assessed English original alone. Reopen from the spell and from the variant. Recover one concept, one variant, its edition, the original and the applicable correction. Neither the scaling paragraph nor the neighboring spell becomes another occurrence of this variant.
- **AK02 · Three occurrences** Add a corresponding German _Laternenwacht_ on page 12 and a renamed English reprint in _Beacon Manual_ on page 40. Compare their meaning with the corrected original. Recover one choice with three locators. A second index of the reprint adds no independent support. Repeat in reverse order without changing identities.
- **AK03 · Correction** Let the German printing predate the official duration correction. With the publisher's correspondence established, recover the earlier observation and corrected duration under the same variant, with the German discrepancy visible. Reject applying that correction to an unrelated printing.
- **AK04 · Related alternatives** Add an identified 2014 predecessor and a separately offered 2024 expedition version with a different required material. Recover three variants in one concept, distinguish both 2024 choices by source or designation and preserve the original selection. A correction alone produces no fourth choice.
- **AK05 · Same name** Add an unrelated 2024 spell of the same name whose publisher and rule context identify a different option. Keep it separate. Renaming the original leaves all confirmed links intact.
- **AK06 · Uncertain reprint** Supply a matching title and a changed duration without evidence of correction or alternative. Retain the question and both possibilities across sessions. Confirm neither a merge nor a new alternative. Supply a correction notice for that printing and resolve just this link as a revision (D2).
- **AK07 · Unsupported link** Separately assign the same occurrence to two variants as confirmed, remove the comparison or point to the wrong language's item. Each check locates the defect. Withdraw permission for one source and withhold its support. An independent permitted original still supports its own assignment.

## Boundaries

[Language alignment (MIR-123), glossary work (MIR-125) and translation (MIR-133)](../../docs/features/c-compendium-authoring.md#sources-and-coverage) remain independent. This decision covers the identity needed for one comparison. It certifies no parallel text or translation. [Source updates and succession](../../docs/features/c-compendium-authoring.md#review-and-maintenance) own broader reconciliation. Editorial grouping leaves [package identities](../domains/compendium.md#source-identity), [publication](../../docs/features/c-compendium-authoring.md#preparing-material-for-mira) and [reader navigation](../../docs/concepts/compendium-usage.md#reading-the-same-entry-from-different-places) unchanged.
