# Assess a source and its permitted uses

Use [sources.yaml](sources.yaml) to locate and assess a rule passage (MIR-116). Keep this file separate from [package inputs](../compendium/sources/). It contains synthetic metadata and simulated references. Use no excerpts.

After `mise run dependencies`, run these commands from the repository root.

```sh
mise run editorial:check
mise run editorial:check inventory guide-v1-en-lantern
mise run editorial:test
```

## Read the result

The first command prints a JSON report for each assessed scope. Find the matching `origin` in the YAML file, then look up its capture and evidence IDs there. The second command returns only the current inventory decision and its terms for that exact ID. It exits with status 1 for a missing or unknown scope or a blocked use. The tests repeat the check in fresh processes and exercise invalid records in temporary copies.

- **A1 · Scope** The English _Field Guide_ version 1 entry `guide-v1-en-lantern` covers _Lantern Ward_ in chapter 2 on pages 8–9. The next spell starts on page 9 outside this scope.
- **A2 · Lookup** Follow `from` on both indexes through `scan` to that single original. Read the `reason` on `index-old` to see why it misses the continuation. Use `index-current` to find the pages and check the scan against the original.
- **A3 · Authority** The `basis` contains the English original and correction `e1`. The translation and clarification have separate roles in `context`. Neither the transcript nor the two generated answers can override the correction. Follow `editorReview` to the question on `reply` about the conflicting printing.
- **A4 · Permission** Read `permissions` independently of the value of the evidence. Private lookup and structural inventory facts are usable under the listed terms. Use your own labels. The insert conflicts with the cover notice on storage, translation remains unassessed and redistribution is excluded. No decision alone authorizes transcription or publication. Follow the [source policy](../docs/operations.md#rules-and-sources).

## Record another assessment

Use a YAML list with one record per scoped English original. Keep IDs stable. Start with a lowercase ASCII letter and use up to 64 lowercase letters, digits or hyphens. Source IDs are unique across the file. Within a record, use distinct IDs for the original, captures, evidence, terms, decisions, excerpt parts and approval. Use nonblank text for scalar fields. Quote numbers and dates. Omit aliases and extra fields. Write only safe editorial summaries in reasons, terms and questions.

- **B1 · Original** Assign an `id` to this specific copy and passage. Identify the publication, issuer, version, language (`en`) and location. Record the rules edition, publication date and revision separately. Include retrievable references to the copy and terms. A changed scope requires a new identity.
- **B2 · Captures** Record at least one path. Set `from` to the original or another capture in the same record. Describe the method, changes, limits, currency, reliability and work saved. Explain every `useful` or `excluded` result.
- **B3 · Evidence** Use an empty list if there is no additional evidence. For each item give a reference, contribution and role as in the example. Set `appliesTo` to the exact source ID after checking applicability. Record only applicable official corrections as `erratum`. Add a `question` for editorial review. A `conflictsWith` link to the original or another evidence item requires a question.

## Decide or reassess a use

- **C1 · Basis** Add a `terms` entry for the assessed use. Match `appliesTo` to the source ID and repeat its version, language and revision. Give the exact notice location in `ref`, covered material, restrictions, required credit and change notices. Record the editor's reading as `effect` (`permits`, `prohibits` or `disputed`). Public access and official status establish no permission.
- **C2 · Decision** Append to `decisions` with an ID, `use` (`lookup`, `inventory`, `storage`, `translation` or `redistribution`), `result` and `reason`. For `usable`, link the matching permitting terms ID in `termsRef`. The original's general notice locator cannot substitute for this link. For `excluded` or `open`, link available terms and explain the exclusion or gap. Only `open` requires and accepts a `next` clarification step. Omit the decision for an unassessed use. Both lists are optional.
- **C3 · History** Keep earlier entries. Append new terms when the basis changes and link the new decision to the previous ID for that use with `supersedes`. The last linked decision governs. For example, follow `disputed-storage` back to `initial-storage` to see why storage was reopened. To resolve it, record the publisher's answer and append a storage decision superseding `disputed-storage`. Leave other uses unchanged.
- **C4 · Conflicting evidence** When a new notice disputes or prohibits a previously usable purpose, link it from an open or excluded decision. The checker rejects a usable claim if its history omits a recorded conflict or prohibition for that use.

Invalid input exits with status 1 and reports the file, zero-based record path and failed condition, or a line for YAML syntax errors and unsupported aliases. Repair the indicated field and rerun. The checker verifies structure, relationships and recorded scope. The editor must verify accuracy, applicability, conflicts and terms under the [shared editorial checks](../specs/features/source-assessment.md#shared-editorial-checks).

## Check excerpt approval

Before taking wording for repository storage, check the exact scope ID and one or more part IDs. This example deliberately exits with status 1. The simulated approval covers both pages, but storage is disputed.

```sh
mise run editorial:check excerpt guide-v1-en-lantern opening scaling table notes
```

- **D1 · Parts** In `excerptParts`, name only the parts under assessment. Give each a stable ID, the source ID in `appliesTo`, a quoted positive page number and a `boundary` of `clear` or `uncertain`. Use a separate ID for each page of a passage that continues. The example runs from the opening on page 8 through the scaling paragraph, table and notes on page 9, ending before the next spell. A page alone never identifies an approved part.
- **D2 · Decision** Omit `excerptApproval` until the editor explicitly approves a range. Record one ID and a traceable decision `ref`. Match `appliesTo`, publication, version, language and revision to the assessed copy. List each covered `part` and its `page` under `parts`. Follow the same decision for every listed part. An uncertain boundary still blocks that part. A changed scope requires its own assessment and approval.
- **D3 · Result** The full report lists independent `blockers` under `excerpts`. The excerpt command prints only the scope and requested locators when all parts pass. Otherwise it reports the blocked parts and reasons and exits with status 1. Check any clear subset separately. Only the current storage decision counts. Recheck after changes and observe its obligations. Translation and redistribution remain separate.
- **D4 · Simulation** `mise run editorial:test` uses temporary copies to resolve the notices, remove and restore the simulated approval, then dispute storage again. These checks require no inventory or source text. They grant no permission for real excerpts.
