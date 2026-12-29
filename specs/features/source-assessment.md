# Source assessment

[Source assessment (MIR-116)](../../docs/features/c-compendium-authoring.md#sources-and-coverage) lets the editor ask Codex whether a particular source can support a particular use in Mira. The result gives the basis, limits and next permitted action even when the editor rejects the source. It applies the [source policy](../../docs/operations.md#rules-and-sources) to the [authoring workflow](../../docs/concepts/compendium-authoring.md#starting-with-a-publication).

## Identify the evidence

- **R01** Start with a candidate and the intended use. Identify the publication, issuing body, version, language and relevant location. Keep the rules edition separate from the publication date and revision. Give the editor enough information to find the assessed copy and its terms again.
- **R02** Trace the material back to its origin. Distinguish the original, official translations, errata, official clarifications and third-party derivatives. Record the capture method and known transformations separately. A scan, extracted text and mirror of the same original share one line of evidence.
- **R03** Explain what this source can establish, which corrections apply, how current and reliable it is for that purpose and what work it saves. A convenient index may help locate a passage without establishing its wording. The English original with applicable official corrections governs the rule. Follow the [precedence of evidence](../../docs/concepts/compendium-authoring.md#establishing-the-answer). An informal comment or agreement between generated answers cannot settle a ruling.
- **R04** Identify the terms and where they were found, permitted material, restrictions, required credit and change notices for each intended use. Record missing or conflicting evidence explicitly. Never infer permission from public access, official status or another language's terms.

## Decide each use separately

**R05** Return a decision for each requested use within a named scope. Distinguish locating evidence, recording inventory facts, storing wording in the repository, translating and redistributing it. An unassessed use remains open. A narrower permitted use may proceed independently.

| Result   | Editorial consequence                                                                                                                              |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Usable   | Explain why the source supports this use and list applicable obligations. Check any required excerpt approval separately.                          |
| Open     | Identify the missing evidence or conflict and what would settle it. Block that use pending review.                                                 |
| Excluded | Record why the source is unsuitable, prohibited or offers insufficient value. Keep the decision discoverable without retaining prohibited content. |

- **R06** For actual excerpts, require the editor's explicit approval of a bounded range in a particular publication version and language. Record the scope and a traceable reference to the decision. A single approval covers the named range, including its identified parts, without asking again for each passage. Never expand it implicitly to adjacent material, another revision or another language. An ambiguous boundary covers no uncertain part.
- **R07** Before taking wording, require both a usable assessment for the intended use and matching approval. Report unmet conditions separately. Approval cannot override restrictions. A positive assessment alone authorizes neither transcription nor publication. Synthetic fixtures may simulate these decisions without granting permission for real content.
- **R08** When the editor supplies missing evidence, reassess the affected use and retain the basis for the change. If evidence becomes disputed, report affected uses as unresolved until checked. Leave unrelated decisions intact.

## Shared editorial checks

These checks also apply to [publication inventory (MIR-121)](publication-inventory.md), [source texts (MIR-122)](source-texts.md), [concepts and variants (MIR-124)](concepts-and-variants.md) and [rule properties (MIR-127)](rule-properties.md).

- **R09** Keep versioned, machine-checkable editorial records in the Mira repository. A later Codex session can retrieve the same decision, scope, evidence and open issues without relying on chat history. Keep editorial records outside runtime content and the [package build](../domains/compendium.md#package-contract).
- **R10** Automatically check record identity, required evidence references, relationships and scope against recorded decisions. Distinguish a valid record of an open issue from an invalid claim of readiness. Report the affected record, failed condition and relevant location without reproducing restricted wording. Rechecking unchanged inputs gives the same findings.
- **R11** Editorial review establishes the accuracy of the evidence, interpretation of terms and fidelity of wording. Automated checks can verify a recorded basis and its applicability. They cannot establish those judgments. Codex may finish well-supported checks. Refer unresolved conflicts and uncertain interpretations to the editor.

## Acceptance criteria

Use a synthetic publication, _Field Guide_ version 1, English. Its spell _Lantern Ward_ spans pages 8–9 in chapter 2. A second spell starts on page 9. Use simulated terms and decisions throughout.

- **AK01 · Shared origin** Assess a scan and two indexes derived from it. Reopen the result in another session. Identify one original, three capture paths and the limitations of each. Exclude an obsolete index with a retrievable reason.
- **AK02 · Narrow use** Permit inventory facts, leave wording unresolved because notices conflict and exclude redistribution. Return all three results with reasons. Inventory may proceed. A request to take wording fails even with an approval.
- **AK03 · Approval boundary** Resolve the notices in favor of repository storage. Without approval, report that approval is missing. Approve only the English spell including its table and notes. Accept both pages of that spell without a second approval. Reject its neighbor, the German text and version 2.
- **AK04 · Incomplete evidence** Remove the terms reference from a positive decision. The check identifies the unsupported decision. Recording the uncertainty explicitly is valid and blocks that use. Restoring evidence allows reassessment without reopening unrelated uses.
- **AK05 · Authority** Present an informal answer that contradicts an applicable official correction. Flag the disagreement and retain the corrected original as the basis. A third-party transcript cannot overrule it.

## Boundaries

An assessment can finish before any [inventory](publication-inventory.md) or transcription exists. Recording a limited catalogue entry (MIR-117), assessing the impact of a change (MIR-114) and publishing a package (MIR-115) are [separate outcomes](../../docs/features/c-compendium-authoring.md). This specification grants no permission for a real excerpt.
