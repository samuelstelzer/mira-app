# Assess a source and locate its parts

Use [sources.yaml](sources.yaml) to assess a rule passage (MIR-116) and locate its parts in the publication inventory (MIR-121). Keep this file separate from [package inputs](../compendium/sources/). It contains synthetic metadata and simulated references. Use no excerpts.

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

Use a YAML list with one record per assessed passage and printing. Keep IDs stable. Start with a lowercase ASCII letter and use up to 64 lowercase letters, digits or hyphens. Source IDs are unique across the file. Within a record, use distinct IDs for the original, captures, evidence, terms, decisions, excerpt parts and approval. Use nonblank text for scalar fields except the inventory's numeric `order`. Quote page numbers and dates. Omit aliases and extra fields. Write only safe editorial summaries in reasons, terms and questions.

- **B1 · Copy** Assign an `id` to this specific copy and passage. Identify the publication, issuer, version, language and location. Record the rules edition, publication date and revision separately. Include retrievable references to the copy and terms. A changed scope requires a new identity. For a German translation or English reprint, set `originalScope` to the English original's ID. Only the original has a governing `basis`.
- **B2 · Captures** Record at least one path. Set `from` to the original or another capture in the same record. Describe the method, changes, limits, currency, reliability and work saved. Explain every `useful` or `excluded` result.
- **B3 · Evidence** Use an empty list if there is no additional evidence. For each item give a reference, contribution and role as in the example. Set `appliesTo` to the exact source ID after checking applicability. Record only applicable official corrections as `erratum`. Add a `question` for editorial review. A `conflictsWith` link to the original or another evidence item requires a question.

## Decide or reassess a use

- **C1 · Basis** Add a `terms` entry for the assessed use. Match `appliesTo` to the source ID and repeat its version, language and revision. Give the exact notice location in `ref`, covered material, restrictions, required credit and change notices. Record the editor's reading as `effect` (`permits`, `prohibits` or `disputed`). Public access and official status establish no permission.
- **C2 · Decision** Append to `decisions` with an ID, `use` (`lookup`, `inventory`, [`catalogue` or `target-display`](#check-display-permissions), `identity`, [`duration`](#verify-a-qualified-duration), [`requirements`](#check-spell-requirements), [`material-schedule`](#compare-material-minimums), [`weight`](#check-equipment-weight), `storage`, `translation` or `redistribution`), `result` and `reason`. For `usable`, link the matching permitting terms ID in `termsRef`. The original's general notice locator cannot substitute for this link. For `excluded` or `open`, link available terms and explain the exclusion or gap. Only `open` requires and accepts a `next` clarification step. Omit the decision for an unassessed use. Both lists are optional.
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

## Locate inventoried parts

Check the inventory terms first. The second command reads the [partial inventory](../specs/features/publication-inventory.md) in publication order. The example uses normalized locators for Lantern Press, Field Guide v1 EN, chapter 2, pages 8–9. The spell continues with a scaling paragraph and a table. Its footnote qualifies the second cell of the first data row. The next spell is outside the range.

```sh
mise run editorial:check inventory guide-v1-en-lantern
mise run editorial:check parts guide-v1-en-lantern
```

- **E1 · Assessment** Set `inventoryScope` on the source to the assessed chapter ID, selected `item` ID and permitted `page` through `pageTo`. Use the chapter itself as the item only for an assessed chapter. Omit both pages for unpaginated material. Match `inventory.appliesTo` and the four copy fields to that source. Link `decision` to its current usable inventory decision. A missing, superseded or blocked decision withholds the entries and the parts command exits with status 1. Review the new terms and the saved facts before updating this link.
- **E2 · Location** Give every entry its own editorial `locator`. For each part under the chapter, add a quoted `page` and optional `pageTo`, or a precise section `anchor` for unpaginated material. Record the exclusive end of a spell or equipment entry in `endBefore`. Use only original editorial descriptions, including any optional `label`. The editor checks accuracy, acceptable wording and the match between the recorded scope and the notice.
- **E3 · Order and identity** Give each `chapter`, `spell`, `equipment`, `rule` and `table` a stable inventory ID. Use `parent` within this inventory for every part except the chapter. Assign positive integer `order` values unique among siblings. File order and labels can change independently. Keep `paragraph`, `scaling`, `example` and `explanation` with their owners. Give dependent parts IDs only when independently consulted or cited. Locate a shared rule once and record each `mention` at its original location with the rule ID as `target`.
- **E4 · Table** Keep each `row` under its table. Identify the inventoried value by its `cell` coordinate, such as `r1c2`. Give each `caption`, `unit`, `condition` and `footnote` the same table parent. Set `qualifies` to a recorded cell of that table or `all` for the whole table.
- **E5 · Review** Fix reported entry paths and rerun. A successful structural check leaves `completeness` open pending [comparison with the source](#compare-a-range-with-the-original). It grants no excerpt permission.

## Compare a range with the original

Use `parts` to see the current state, including open questions. Request the exact scope and item with `range` when selecting a complete inventory for later text work.

```sh
mise run editorial:check parts guide-v1-en-lantern
mise run editorial:check range guide-v1-en-lantern ward
```

- **G1 · Evidence** Omit `inventory.comparison` before the first check. Compare the passage with the assessed original, including its start, continuation, table qualifications and exclusive end. In `comparison`, record a traceable editorial `ref`, the source ID in `appliesTo`, the selected `item`, the original's `copyRef`, publication, version, language and revision. The example simulates this check with structural facts only.
- **G2 · Observations** In `examined`, record facts confirmed against the original in reading order, including the containing chapter. Use the same fields as the corresponding entries except the display `label`. Keep these observations independent of inventory edits. Only the editor can discover omissions by checking the original. The checker detects missing, changed or reordered observations. In the report, `examined` and `unexamined` give zero-based positions in the ordered `entries`.
- **G3 · Gaps** Set `result` to `open` and list each gap with a `part`, the best available `locator`, a safe editorial `reason` and a `status` of `unexamined`, `deferred`, `missing`, `ambiguous` or `restricted`. Use `deferred` for a check explicitly postponed. If page 9 is unavailable, record the unexamined continuation and the question about the end with `part: end`. Omit the selected spell's unknown `endBefore` until resolved. Never infer absence from an empty inventory slot.
- **G4 · Recheck** After locating the continuation, update the entries and recheck the affected observations under the same item ID. Set `result` to `complete` only after checking all parts and boundaries. Supply `gaps: []`. The checker rejects unsupported completion. It cannot certify the editor's judgment or permit taking wording.
- **G5 · Selection** The `range` command exits with status 1 for an open, blocked or mismatched selection. For the example it returns the ordered parts of `ward` and their chapter context. The spell's `completeness` is `complete` while `publicationCompleteness` stays `open`. Neither transcription nor another language is required. [Check excerpt approval](#check-excerpt-approval) separately.

## Extend a spell inventory to its chapter

The two chapter assessments in [sources.yaml](sources.yaml) use the same synthetic print copy. Both contain an example on page 9. Find each by its stable ID, parent and locator. The display label `Example` and the order of records in the file can change independently of publication order.

```sh
mise run editorial:check parts guide-v1-en-chapter-two
mise run editorial:check parts guide-v1-en-chapter-three
mise run editorial:check range guide-v1-en-lantern ward
```

- **J1 · Scope** Assess the chapter under its own source ID and inventory decision. Set both `inventoryScope.chapter` and `inventoryScope.item` to the chapter ID. Record the chapter's boundaries and new parts in `inventory.entries`. Put the source IDs of complete bounded items in `inventory.includes`. Use the same copy, edition, language and chapter context. An unavailable or incomplete item withholds the extension. No wording approval carries over.
- **J2 · Reuse** Store the spell and its parts once in their original scope. The checker assembles the chapter on every read. A repeated entry matches by ID or, for dependent parts without an ID, by parent and sibling order. Keep the original IDs and publication order. The chapter report lists each retained comparison reference and its ordered positions under `extension.retained`. The expanded chapter boundary, second spell and example remain in `extension.unexamined` until checked. The chapter context in the spell comparison alone cannot establish the chapter boundary.
- **J3 · Conflict** If a new location disagrees, record it as a proposed entry in the chapter with the same identity and structure. Inspect `extension.conflicts` for the previous position in the ordered chapter, the proposed file path and changed fields. The report keeps the earlier facts and comparison. The affected item's `recheck.conflicts` locates each dispute in that item's own order, even when a second, incomplete item prevents assembling the chapter. Both ranges remain open and the affected spell cannot supply a draft. Recheck structural changes in the bounded inventory first.
- **J4 · Recheck** Compare the disputed part with the original. If the earlier finding holds, correct the proposal and record the confirmed observation in the chapter's `comparison.examined` with a new reference. If the earlier finding was wrong, correct the bounded inventory and its comparison against the original before reconciling the chapter. Preserve the earlier evidence in version control. Recheck both scopes. The chapter report lists only observations confirmed by the new reference in `comparison.examined`. Both new and retained checks count towards completeness. Keep gaps for the remaining unchecked parts and leave the publication open.

## Count spells in an open chapter

Use the [saved selection](coverage.yaml) for [coverage assessment (MIR-128)](../specs/features/coverage-assessment.md). It asks two questions about the English first printing of the synthetic _Field Guide_. Which spells have a complete inventory? Which have verified official wording?

```sh
mise run editorial:check coverage open-chapter
```

- **COV1 · Select** Match the publication, version, revision, language and copy reference in [sources.yaml](sources.yaml). Set the source scope, item and inclusive page bounds for a spell and its containing chapter. The chapter must include that bounded spell. Keep the two outcomes and omit totals and completion claims. The full audit also checks the saved selection.
- **COV2 · Count** Read the spell alone in `ranges[0]`, the chapter in `ranges[1]` and the union in `combined`. Follow each item ID to `members` and its inventory decision and comparison via the source scope. The chapter retains the same checked spell, so it contributes once. The second marker on page 9 identifies an unchecked spell. The chapter and union have an unknown expected total (`null`). The unchecked positions and remaining comparison appear under `unexamined` and `continuation`. The publication stays open.
- **COV3 · Verify** Inspect the ordered `parts` through the note and the exclusive end in the spell inventory. For official wording, follow the separate storage decision, excerpt approval and per-part checks in `members[].wording`. The example has no transcription. A structural check cannot settle the wording. Recheck after a change. A documented gap is valid, while an unsupported completion claim fails at the relevant record and withholds the counts.

After storage withdrawal, blocked parts show their status without earlier comparison notes or free decision text. If an inventory decision blocks a chapter, table range or printing, its slot in `ranges` shows only the limit and an unknown extent. Continue with the independently permitted ranges. The combined expected total stays unknown.

## Count independent tables

The [saved selections](coverage.yaml) form a list with distinct IDs. Run the following check to compare three chapter ranges from the synthetic _Field Guide_ in one request.

```sh
mise run editorial:check coverage expected-tables
```

- **COV4 · Establish the scope** Select `kind: table` and `outcomes: [inventory]`. Give each chapter its own source scope, copy details, item and inclusive page bounds. For the English chapter on pages 18–19, the simulated register in `survey.ref` establishes all independent tables and their dependent parts between the checked markers. Record the expected IDs and cell links in `survey.tables` even for missing, restricted or deferred positions whose existence may be recorded. Only the editor can confirm the register against the original.
- **COV5 · Trace a gap** Follow each member to its [inventory comparison](sources.yaml). Use the expected ID as `gaps[].part` and describe the location and reason in your own words. The first two grids have checked rows. The third lacks the footnote qualifying cell `r1c2` on page 19. Multiple gaps keep that table open once. Follow `needed` for the next check.
- **COV6 · Recheck** In a synthetic copy, add `dusk-note` as a footnote under `dusk` at order 2 on page 19 with its own locator and `qualifies: r1c2`. Leave the gap unexamined until the [original comparison](#compare-a-range-with-the-original) confirms it. Record the matching observation and updated reference, remove the resolved gap and mark the chapter complete only after checking every position. Rerun the command. Three tables now meet the inventory outcome.
- **COV7 · Read the other ranges** The complete comparison on pages 9–12 establishes zero independent tables. The German chapter on pages 24–25 has boundaries but no inventory. Its expected total is `null` and the result explains the missing check. Neither range gives a percentage.
- **COV8 · Reopen a boundary** Reserve `start`, `continuation` and `end` for chapter gaps in `comparison.gaps[].part`. An unresolved boundary leaves the expected total unknown. Read the affected range's `gaps` for the location, reason and next comparison. Known tables and independent ranges remain available.

## Count variants across printings

Run the [saved material selection](coverage.yaml) to compare the corrected English original, its German printing, the renamed English reprint and the 2014 predecessor.

```sh
mise run editorial:check coverage ward-materials
```

- **COV9 · Select** Use `unit: variant`, `kind: spell` and `outcomes: [material]`. Each range selects one bounded inventory item by `scope` and `item`. Check the publication, version, evidence language and boundaries in `ranges`. Pin the printing in `revision` and the rules edition in `rulesEdition`. A repeated scope or a mismatched printing invalidates the selection.
- **COV10 · Trace** Read `occurrences` as source scopes. Follow each scope to its inventory comparison and [assignment](#compare-printings). The English group has two confirmed variants and the German group has one. Their union has two. Follow each variant ID to one entry in `findings` for the [governing material evidence](#trace-material-evidence-across-printings). Both material questions remain open. The 2024 spell has an illegible minimum and both originals lack a consumption clause for one object.
- **COV10a · Recheck a supplement** If the optional German observation or its assignment becomes restricted, the original minimum and its counts remain available. Follow `minimum.translationGap`. After a new permission, renew the affected observation or assignment, then check the comparison with the corrected original as in M13. Only the current comparison can restore `minimum.discrepancy`. A broken link to an observation or printing still invalidates the report.
- **COV10b · Read partial groups** A withheld inventory leaves the expected total unknown for its language and for the combined selection. A permitted printing that depends on a restricted original keeps its location and an open assignment. Independently checked printings and other languages retain their results.
- **COV10c · Resume an original** After renewing inventory permission, check the inventory decision first. After an inventory or identity change, recheck the original assignment. Compare each dependent printing with the new original basis separately. An unresolved link keeps that language's total open. A confirmed assignment can still have an open material question. Recheck the list, individual facts, schedule and optional translation before using the earlier findings again. Missing references and links to the wrong original remain errors.
- **COV10d · Verify a pending comparison** Coverage checks whether the last jointly usable inventory and identity decisions for this copy reproduce the saved comparison. Only that match explains a pending assignment or material finding after renewal. An unknown decision, an altered printing assessment or a material comparison from another variant invalidates the report. Earlier permissions never authorize current use.
- **COV10e · Check either side** If one printing is restricted or awaits a fresh inventory check, the other side of the comparison still needs a matching basis. A mismatch stops the selected report at the affected range without identifying the restricted copy. A separate selection of independent printings remains available.
- **COV10f · Locate a broken reference** Each `comparison.corrections` must be a list of nonempty text references, even while permission or a new assignment check is pending. Use `[]` when no correction applies. Malformed lists and duplicate identities prevent every lookup that needs that catalogue. A reference to the wrong copy, correction or revision question invalidates that occurrence and any comparison that relies on it, even when the original lies outside the selection. An independent selection in the same file remains usable. Direct assignment checks and the full audit still reject broken references.
- **COV11 · Recheck** The [coverage tests](../scripts/editorial/coverage.test.ts) add a fifth location in a temporary copy, a second printing of the 2014 spell with its own [assignment question](#resume-an-uncertain-assignment). Its scope appears in `unresolved`. The English and combined variant totals have `expected: null` until the printing is identified. After simulated correction E4 and a fresh comparison, the fifth location joins the predecessor. The material findings and the unrelated question about the third Beacon Manual printing stay unchanged.

## Assess a material review

Run `mise run editorial:check coverage signal-kit` to reopen the [bounded review](#close-a-material-review). The [coverage selection](coverage.yaml) names the review by ID. Keep the variants and deferrals in [material-review.yaml](material-review.yaml) alone.

- **COV12 · Count** Read `combined` for the whole pass, `languages` for the language of the governing originals and `ranges` for each source. Each outcome lists the variants that meet it, remain open or have no applicable question. Three of four selected variants were examined. Two meet the full material requirement, including the harbour signal. Its confirmed lack of material leaves three variants in `minimum.expected`. Only the flare has a settled minimum.
- **COV13 · Locate** Follow a variant from `reasons` or an outcome to its range and `findings`. On page 24 the hook quantity and consumption are known. The paragraph and insert H disagree on the minimum. The deferred ward on pages 8–9 needs a clearer copy before examination. Read each gap's `part`, `reason` and `needed`. Several gaps can explain one open answer. Closing the review creates no follow-up task.
- **COV14 · Repeat** Rerun after changing an observation or decision. A checked restriction counts as an examination. In an open pass, a missing review is unexamined. To close the pass, examine the variant or defer it explicitly. A deferral remains unexamined even when an earlier pass has evidence. Without current permission the report withholds the deferral notes and gives a safe next step. Only a confirmed exclusion removes a variant from the minimum total.

The [coverage tests](../scripts/editorial/coverage.test.ts) save a separate [synthetic pass](../scripts/editorial/material-pass.fixture.ts) in a temporary workspace. Of 300 examined spells, 245 have clear requirements, 40 require no material and 15 have illegible minimums. This settles 285 material questions and 245 of 260 applicable minimum questions.

## Compare a spell minimum and an equipment weight

Run `mise run editorial:check coverage property-gaps`. The [selection](coverage.yaml) names one confirmed spell variant under `minimum` and one equipment variant under `weight`. Each result has its own source range, expected variant count, examined and settled members, and finding. The saved examples still show a 7 GP minimum for the lens and weights of 2 lb and 3 lb for the four rods.

- **COV15 · Absence** In a temporary copy, the [coverage tests](../scripts/editorial/coverage.test.ts) recheck the [lens minimum](#check-spell-requirements) on page 36 of _Coastal Optics_ with `statement: no-minimum`. The spell still requires one lens. The absence settles one applicable minimum question without assigning a price. Only a confirmed lack of material removes the spell from that count.
- **COV16 · Unknown unit** The tests also simulate an illegible unit on page 16 of the _Field Guide_. Follow `weight.finding.gaps` to the required clarification and `weight.finding.evidence` to the heading and cell. Both amounts remain visible with the set size and the case exception. Together they leave one examined weight question open.
- **COV17 · Recheck** Restore only the unit and repeat both [weight comparisons](#check-equipment-weight). Check the set size and the note against the same cell before recording each new basis. Reopening the selection now shows one settled weight question. The spell finding stays unchanged.

## Check display permissions

Run `mise run editorial:check coverage use-limits`. The [saved ranges](coverage.yaml) select one bounded spell in each of two printings. Read each range in its own language. The English inventory locates the spell on pages 8–9. Storage is open and redistribution is excluded. Both gaps belong to one open wording result. The repository example leaves catalogue and fact display unassessed.

- **COV18 · Evidence** Follow the scope and decision IDs into [the assessment](sources.yaml). Check each output separately. A catalogue citation needs the inventory and a `catalogue` decision. The qualified target requirement needs both `requirements` and `target-display`. Follow its original occurrence to [the target comparison](requirements.yaml). Check count including scaling, willingness and distance together. An unknown distance leaves a partial finding. Wording needs storage, [approval](#check-excerpt-approval) for every position, a current [complete comparison](#compare-a-complete-spell) and redistribution. Pending positions use zero-based inventory indices.
- **COV19 · Simulation** In temporary copies only, add a presentation review to a range under `catalogue`, `targets` or `wording`. Match `scope`, `language`, `use` (respectively `catalogue`, `target-display` or `redistribution`) and the current `decision` ID. Give the check an identifier in `ref` and set `support` to `supported` or `unsupported`. Record the reviewed `credit`, `changes` and `restrictions` exactly as assessed for that use. Missing or changed obligations leave the output open. The editor must verify their fulfillment. This simulation grants no permission or actual display capability.
- **COV20 · Limits** The [tests](../scripts/editorial/coverage.test.ts) permit only the English citation before resolving storage and removing the simulated approval. They also withdraw inventory access for one printing at a time. Find that range by its position in the selection. Only the decision outcome and unknown extent remain. A different printing cannot supply its members. The report never prints a transcription.

## Assess a German reading

Run `mise run editorial:check coverage ward-reading`. The [selection](coverage.yaml) names the confirmed spell variant, its governing English scope and two languages. The checked-in example has no verified wording. The German printing on page 12 predates the English correction. Follow `governing.effects` to the original occurrence and its observations in [the variant catalogue](variants.yaml). The comparison basis covers the effects, conditions and exceptions.

- **COV21 · Original** Keep `evidenceLanguage: en` and choose `readingLanguage: de` or `en`. In a synthetic copy, [verify the complete spell](#compare-a-complete-spell) and simulate a redistribution decision. Under `presentation`, give the English wording review described in COV19. For German, the report offers English as `fallback`. Both `reading` and `officialWording` remain open. The latter requires a verified printing in the requested language that matches the current variant.
- **COV22 · Reading** Follow the [synthetic exercise](../scripts/editorial/wording.test.ts) in a temporary copy. Simulate a separate `translation` decision on the original. Add a `translation` record to the selection with a distinct version ID in `id`, the same `scope` and `variant`, `language: de` and `label: editorial`. Record no text. In `review`, link the translation ID in `translation`, the current `original.basis` in `basis` and a simulated check ID in `ref`. Use a new translation ID for changed material. Renew the review when the verified original changes.
- **COV23 · Display** In `translation.permission`, record the translation decision ID in `decision` and its checked `credit`, `changes` and `restrictions`. In `translation.presentation`, check redistribution separately as in COV19 with the original scope, `language: de` and the translation ID in `translation`. Only a supported, permitted and reviewed editorial reading closes the German reading gap. Reopen the selection after each change. An English display check alone cannot establish German support. Neither check grants a real permission or changes any effect.

## Assess support for individual effects

Run `mise run editorial:check coverage ward-effects`. The [selection](coverage.yaml) compares the original's two effects against simulated capabilities. The opening on page 8 has support. The illustration in that paragraph (position 2) explains the opening and contributes no third effect. Extending protection to another door on page 9 needs `extend-protection` and remains manual. Each position needs a current, permitted inventory comparison. An unchecked effect stays open. An unchecked example leaves the expected total unknown until its exclusion is confirmed.

- **COV24 · Survey** Under `application`, record the governing occurrence, rules edition, printing and a private comparison reference in `ref`. Check the expected `parts` against the permitted [identity observations](variants.yaml). Give each part a distinct ID and its zero-based position in the bounded spell inventory. A gap against the position, its exact locator or its linked excerpt such as `opening` also applies to the example there. List each effect's conditions, inputs and required capability as identifiers. Exclude an example only with `kind: example` and `reason: explanation-only`. Start `basis` at `pending`. After comparing the complete list with the current original and corrections, record the digest reported by the checker.
- **COV25 · Check** In `checks`, identify the effect in `part`, the current survey in `basis` and the simulated check in `ref`. List only confirmed conditions and available inputs. Record the capability ID, check reference and `support` of `supported` or `manual` separately. Missing checks, inputs or conditions leave the effect unverified. Follow `application.effects[].gaps` to the required check. Count each open effect once.
- **COV26 · Repeat** In the [synthetic exercise](../scripts/editorial/wording.test.ts), verify and allow English display as in COV21. Replace only the second capability check with a new supported check. Both effects now count. Changing the reading language preserves those findings. These simulations assess feasibility under [the compendium decision](../docs/adr/0026-compendium.md). They grant no use, execute no rules and describe no installed package.

## Reassess a closed selection

Run `mise run editorial:check coverage ward-reassessment` to reopen the [saved pass](coverage.yaml). Its closure records the end of one review. Every run rebuilds inventory and display from the selected spell and checks the [equipment weight](#check-equipment-weight) against its own evidence.

- **COV27 · Scope** Record `status: closed`, a review ID in `ref`, the equipment variant in `weight` and the bounded spell ranges under `passages`. Match each scope, item, printing, language, copy and page range exactly. List a passage only once within this pass. A separate chapter selection may still include the spell. Omit totals and completion claims. Resolve any invalid references at the reported record before relying on counts.
- **COV28 · Recheck** In a synthetic copy only, [verify the English wording](#compare-a-complete-spell) and supply the simulated presentation review in `passages[].wording` as in COV19. Inspect `wording.gaps` and the zero-based inventory positions in `pendingVerificationPositions`. After checking the current wording, permission, credit, changes, restrictions and support, record the returned passage digest in `passages[].basis` and rerun. The stored digest cannot replace a missing check.
- **COV29 · Withdraw and restore** The [exercise](../scripts/editorial/wording.test.ts) supersedes redistribution alone with an exclusion. The passage remains inventoried while its display is open. The equipment findings stay unchanged. After a new usable decision, renew the presentation review and its basis. A changed note requires a fresh comparison of that position before renewing the display review. No command in this assessment prints the passage.

## Identify an original spell

The [synthetic assignment](variants.yaml) identifies the first English printing of _Lantern Ward_ in [the inventory](sources.yaml). The 2025 publication describes a 2024 option. The correction to its duration applies to that option. The scaling paragraph, reference to another rule and neighboring spell supply no further occurrences.

```sh
mise run editorial:check identity guide-v1-en-lantern ward
mise run editorial:check assignment guide-v1-en-lantern ward
mise run editorial:check variant v-lantern-ward
```

- **V1 · Check the basis** Assess `identity` for the specific original and applicable corrections. The first command checks this decision and the bounded inventory item. Resolve an uncertain start, end or location first. Check each recorded correction location against the inventory and verify that the terms cover the corrected original. The simulated notice permits a private comparison in the editor's own words. Storage of the original wording remains disputed.
- **V2 · Record the choice** Give each concept, variant and occurrence a distinct stable ID in `variants.yaml`, using the source ID syntax. Set the concept and variant kind to `spell`. Link the variant to its concept and record the rules edition and display label. Link the occurrence to the variant and to the exact `scope` and `item`. Keep the IDs through renames and reordering.
- **V3 · Compare** Apply the [identity criteria](../specs/features/concepts-and-variants.md#decide-what-belongs-together) to the corrected original. Record a traceable log reference, publisher's designation and context, governing meaning, differences and reason in `comparison`. Copy the checked decision ID, copy reference, list of erratum IDs and `basis` from the first result after review. The digest detects changes to the evidence. Only the editor can judge meaning.
- **V4 · Cite wording when used** If the comparison relies on a [verified source text](#compare-a-complete-spell), append `--wording` to the first command. Record its `wording.ref` in `comparison.wordingRef` and use the resulting `basis`. The checker verifies the current text and approval without printing the text. Direct comparison with the original needs no saved wording.
- **V5 · Reopen** The last two commands return the same choice with its evidence. An unknown selection or unsupported comparison exits with status 1. The general check also validates saved assignments. Preserve the previous reasoning in version control where permitted. Resolve the reported issue and repeat the comparison before renewing the evidence.

## Compare printings

These queries reopen one choice from the German translation and the renamed English reprint. The last query follows the variant to the [separately permitted duration](#verify-a-qualified-duration).

```sh
mise run editorial:check assignment guide-v1-de-wacht wacht
mise run editorial:check assignment beacon-v1-en-guard guard
mise run editorial:check duration v-lantern-ward steady-light indoors
```

- **P1 · Locate** Check each copy against its own inventory, terms and decisions. Use `identity <scope> <item>` as in V1 for each printing. The two indexes in _Beacon Manual_ both locate the same entry on page 40. They add no independent support.
- **P2 · Compare** Give each occurrence its local `name`. Record the publisher's identification, requirements, effects, conditions and exceptions in `observations`. Compare the role, meaning and differences in V3 on both sides. For a translation or reprint, record its own `scope` in `printing` and take `original` and `originalBasis` from the checked variant. Explain the assignment in `comparison.reason` and fidelity separately in `printing.reason`.
- **P3 · Revisions** Use `matches` for faithful meaning. For `earlier`, cite the governing `correction`, the permitted historical observation in `observed` and the affected printing and `change`. Check the publisher's correspondence and erratum scope. Publication order alone cannot establish either. List only local errata in `comparison.corrections`.
- **P4 · Reopen** Follow both occurrence IDs in `discrepancies`. The German notice permits the historical count on page 12 for comparison only. The English correction applies to the first printing on page 9. Only that original can establish the current duration. No wording, translation or redistribution permission follows.
- **P5 · Recheck** The general check fails on a retained unsupported claim. Targeted queries report withheld printings on standard error and return the remaining supported occurrences. Losing the original blocks its dependent comparisons. After a change, check the affected evidence before renewing its references and digests. Preserve earlier reasoning only where permitted.
- **P6 · Local evidence** Compare the entire bounded spell in the translation or reprint, including the paragraph on timing. Leave the printing unsupported if a cited position is open. Set `printing.localBasis` to `pending` for a new comparison. Run the general check and review the local publisher reference, observations, differences and fidelity against that printing. Only then record the digest reported for `localBasis` and rerun the check. It detects later changes to those records independently of the original.

## Distinguish alternatives

Open the selected spell by its stable ID or by a local occurrence. Read `alternatives` for the other confirmed options in the same concept. Follow their IDs to inspect the original observations, printings and corrections. The 2014 predecessor and 2024 expedition spell each have their own original. The correction to the 2024 door ward adds no choice. The identically named navigation spell in _Harbour Signals_ has a separate concept and an empty list of alternatives.

```sh
mise run editorial:check variant v-lantern-ward
mise run editorial:check variant v-ward-legacy
mise run editorial:check assignment expedition-v1-en-ward camp-ward
mise run editorial:check variant v-harbour-signal
```

- **O1 · Identify each option** Follow V1–V4 and P2 for each independent original. Set the concept's `reference` to one of its variant IDs as the common point of comparison. This carries no preference for play. Keep local names on occurrences. Use the label or original publication to distinguish options within one edition.
- **O2 · Compare both originals** In [the catalogue](variants.yaml), record each pair once in `relationships`. Use an empty list for a first option alone. Give the comparison a stable ID and cite both originals in `ref`. Check their publisher references, roles, requirements, effects, conditions and exceptions. Record `differences`, the `reason` for the decision and `counterevidence` that could suggest another interpretation.
- **O3 · Decide** For each additional member, set `reference` to the concept's reference variant, `subject` to the new variant and `result` to `alternative`. For a demonstrated distinction between concepts, use `separate`. The latter comparison appears at both endpoints without offering a switch. A matching name or similar effect alone establishes neither result.
- **O4 · Recheck** Set `basis` to `pending` and run `mise run editorial:check`. After reviewing both complete inventories, the applicable corrections and the decision, record the reported digest and rerun. A changed basis withholds the comparison from `comparisons`. A variant whose membership needs review remains retrievable by ID without its concept or alternatives if its own identification still holds. Loss of identity permission also withholds the affected original and its dependent printings. The general check fails until the claims are reconciled.

## Resume an uncertain assignment

The third printing of _Beacon Manual_ uses the original title but gives a shorter duration. Inspect the [saved question](variants.yaml) and the original choice in separate sessions. The third command shows the available evidence for the disputed passage.

```sh
mise run editorial:check question q-ward-third
mise run editorial:check variant v-lantern-ward
mise run editorial:check identity beacon-v1-en-ward ward
```

- **U1 · Leave the target open** Add one entry to `questions` per disputed passage. Give it a stable ID, the local `scope`, `item`, `name` and `locator`. List the known candidate variant IDs in `candidates`. Explain the competing interpretations in `reason` and the evidence still `needed`. Keep summaries within the local permission. Even a single candidate has no new occurrence, alternative or property support. The variant lookup lists its questions. An `assignment` lookup requires a confirmed occurrence.
- **U2 · Retain a partial finding** For a translation with a known family but uncertain target, record the same kind of question. To confirm the family alone, add a `concept` record with its `id`, a comparison `ref`, `reason` and `basis`. Start with `pending`. Compare the local evidence to the concept's reference original before accepting the digest from the general check. If this basis changes, the question remains available without the unsupported concept.
- **U3 · Keep two originals** When both options are established individually, record their pair in `relationships` with `result` set to `open`, the two IDs in `reference` and `subject`, both locations in `ref`, a `reason` and the evidence `needed`. For proposed membership use the concept reference as in O3. Both originals show the question in `openRelationships`. The proposed member remains independently identifiable without a confirmed membership or switch.
- **U4 · Record a revision** Keep the question. Add the publisher's erratum to the exact printing in [the source assessment](sources.yaml). Check its applicability, compare the corrected meaning and add one occurrence under the existing variant as in P1–P2. Set `printing.fidelity` to `revision`. Cite the `question` ID, local `correction` ID, permitted `observed` difference and scoped `change`. Follow P6. The [synthetic test](../scripts/editorial/variants.test.ts) applies notice E3 to page 40 of the third printing alone. The catalogue keeps that example open for practice.
- **U5 · Recheck** Follow the `resolution` of a `resolved` question to its occurrence and the variant's `revisions`. A stale comparison returns the question for `review` without the resolution. Check the original, the local evidence and the earlier question before renewing the comparison. The question remains accessible by ID even if its only candidate loses support. Withdrawing identity permission for the disputed passage itself hides the question. The general check reports unsupported records by location. Preserve prior reasons in version control only where permitted.

## Verify a qualified duration

The [synthetic duration](durations/v-lantern-ward.json) records one [rule property](../specs/features/rule-properties.md) for the confirmed 2024 variant. The first command shows the qualified fact with its evidence. The second checks a specific situation. The third exits with status 1 because the footnote excludes outdoor use.

```sh
mise run editorial:check duration v-lantern-ward
mise run editorial:check duration v-lantern-ward steady-light indoors
mise run editorial:check duration v-lantern-ward steady-light outdoors
```

- **Q1 · Permission** Check the current `duration` decision for this printing and the exact `table` and `cell` in its terms. The simulated notice permits storing this qualified fact in normalized form. The inventory and identity decisions alone cannot authorize it. The example uses direct comparison while wording storage remains disputed.
- **Q2 · Compare** Follow the occurrence to the first printing of Field Guide v1 EN, page 9. Compare the cell in `progression` with the original and the applicable correction `e1`. Read the exact count with the column unit, row condition and attached note. The marker limits the steady-light case to indoor use. Check the number and meaning separately. A digest only detects changes to the recorded comparison.
- **Q3 · Record** Send a JSON object containing only `fact` and `review` as shown in the example on standard input to `mise run editorial:duration <variant>`. Use a fresh editorial log reference for each comparison. This exercise supports an exact positive round count for steady light with a location restriction. When relying on a transcription, include the current verified comparison reference as `review.wordingRef`. The command derives `basis` and writes one file per variant. Reopen it with the first command. Keep text out of the record.
- **Q4 · Reopen** For an unresolved qualification or withdrawal, run `mise run editorial:duration <variant> --reopen` to replace the current fact with an open location and the digests of all used log references. Reusing an earlier reference, even with changed spacing, cannot renew the comparison. Reopen the record as part of withdrawing permission, before recording the new decision. This changes the working file only. Read-only checks never remove data or rewrite Git history. They reject a retained claim under blocked terms and report the restriction without the value. The general check accepts an explicit gap.
- **Q5 · Recheck** After renewed permission, a corrected value or a changed note, repeat the comparison against the current evidence before supplying a new review. When citing a revised transcription, [renew its comparison](#resume-a-comparison) first. Rechecking the note alone cannot confirm the duration. Independent assignments remain available.

## Check spell requirements

The [synthetic observations](requirements.yaml) exercise the [target and component cases](../specs/features/rule-properties.md#acceptance-criteria). The first spell has two required materials. The second explicitly requires no material component even though its signal needs a lit lantern.

```sh
mise run editorial:check requirements v-lantern-ward
mise run editorial:check requirements v-harbour-signal
mise run editorial:check
```

- **M1 · Scope** Check the original occurrence and corrected printing. Assess `requirements` separately from wording. Set `requirementScope` to `components` or `targets-and-components`. Name any permitted consumption evidence IDs in `supplements`. Keep one record per variant with its original `occurrence`, current `decision` and the groups examined. Include the current `wordingRef` only when citing a verified transcription.
- **M2 · Compare** Give each observation a review `ref` and the paragraph's sibling `order` under the spell. Check the actual number, unit, qualification and any negation. Start each `basis` with `pending`. Run the check and record the reported digest only after comparison. It detects later edits. The editor establishes what the source says. Verify the material list before reviewing its details.
- **M3 · Targets** Record the count limit (`exactly`, `up-to` or `at-least`), willingness and target distance in feet separately. In this example the extra recipient from slot level 3 qualifies only the count. Cite the scaling paragraph within that qualification. The distance establishes neither spell range nor area. Check duration separately.
- **M4 · Materials** Check verbal and somatic components independently. Match each required material ID to its own quantity, minimum and consumption. A lens worth at least 7 GP has a quantity of one. The spell's silence about expenditure (`no-consumption-clause`) leaves the direct question open. Keep an `official-clarification` and a previously established `editorial-conclusion` separate. Each needs its own reference and matching `consumptionOf` in the same source.
- **M5 · Missing facts** Use `statement: unknown` with `reason` and `needed` for an illegible, unexamined or inconclusive minimum. Star sand remains required and consumed. Only an explicit finding warrants replacing the gap with `statement: no-minimum` and a new review. With `statement: no-material`, omit all material details. Minimum and consumption are then inapplicable. Neither case yields a price or a game effect.
- **M6 · Recheck** A documented gap is valid and keeps the answer incomplete. An invalid or stale claim fails the check. A targeted query can still return independent findings. Revisit the affected evidence before renewing its reference and digest. Remove unsupported facts from the working file when withdrawing permission. The commands only read files.

## Compare material minimums

Run `mise run editorial:check requirements v-lantern-ward` and inspect `components.materials.lens.minimum`. The [synthetic comparison](requirements.yaml) preserves both observations. The [exercise](../scripts/editorial/minimum.test.ts) starts before the correction and repeats the check in fresh processes.

- **M7 · Authority** The publisher issued a binding component schedule with the first printing. Check the original paragraph on page 8 and insert S1, page 1, row 2.1. In [the assessment](sources.yaml), link one `official-schedule` to the occurrence, printing, material and condition. Assess `material-schedule` separately. List the permitted schedule and correction IDs in `supplements`. A scan or another index only locates the original.
- **M8 · Compare** Keep the paragraph review under `minimum`. In `comparison`, give the schedule evidence ID, decision, observed threshold, review reference and reason. Check both amounts as minimums in GP. For unrestricted use, set the schedule condition to `any` and omit `originalCondition`. For location limits specify `indoors` or `outdoors` on both sides. Disjoint cases retain separate answers. Revisit overlapping scopes before comparing.
- **M9 · Dispute** The paragraph requires at least 7 GP and the insert requires at least 9 GP. Until the publisher resolves this disagreement, record the missing evidence in `needed` and omit `correction`. Set `comparison.basis` to `pending`. After comparing both locations, record the digest reported by the command. A documented dispute returns `disputed` with no single value.
- **M10 · Recheck** Record S1a as a `schedule-erratum` with the exact `corrects` ID and printing. It amends only that row. The original duration correction E1 remains separate. Cite S1a under `comparison.correction` with both thresholds in `from` and `to`. Retain the observed 9 GP. Renew the comparison reference, reason and digest after checking the corrected row against page 8. Remove `needed` once they agree. Reopen the result and check for one confirmed 7 GP threshold, then run `mise run editorial:check`.

## Trace material evidence across printings

The [local observations](material-observations.yaml) record what each copy says. The [requirements](requirements.yaml) hold the governing answer once per variant. Reopen these synthetic cases with the following commands.

```sh
mise run editorial:check requirements v-ward-legacy
mise run editorial:check observation third-lens
mise run editorial:check observation german-lens
mise run editorial:check requirements v-lantern-ward de
mise run editorial:check requirements v-lantern-ward en
```

- **M11 · Separate variants** The 2014 oil lamp on page 16 and the 2024 lens on page 8 both require at least 7 GP. Verify each against its own original and inventory. Neither the name nor the amount identifies the option.
- **M12 · Local observation** Check the printing's own `requirements` permission, then record a unique ID, source `scope`, decision, paragraph order, material, minimum and review reference. Use the review procedure in M2. The third Beacon Manual printing has a reading on page 40 and an [open question](#resume-an-uncertain-assignment). Its only candidate gains no evidence. Keep observations free of variant IDs.
- **M13 · Discrepancy** The German printing on page 12 retains the 9 GP threshold from the insert before S1a. Compare its paragraph and date of preparation with the notice and the original. Record the German occurrence, observation ID, reference and reason under `minimum.comparison.translation`. After checking the assignment and corrected schedule, renew this comparison's own `basis` as in M2. This example covers a single unconditional minimum. S1a changes the English insert only.
- **M14 · Reopen** Select `de` or `en` for the spell name in `reading`. The original name and language serve as fallback. Inspect the same `components.materials.lens.minimum.value` in both views. Follow `discrepancy.observation` to the German copy and `correction.source` to S1a. A changed assignment requires a fresh comparison. The permitted local observation and independently supported original remain available. Run the general check after review.

## Close a material review

Run `mise run editorial:check material-review signal-kit` to reopen the [saved selection](material-review.yaml). This read-only command checks the [current findings](requirements.yaml) for one question per spell variant. Which materials does the spell require, in what quantities, at what minimum value and with what explicit consumption rule?

- **M15 · Select** Give the pass an `id`, a `status` of `open` and a nonempty list of `entries`. List each confirmed spell `variant` once. To leave a variant for later, add `deferred` with a `reason` and a concrete next step in `needed`. This applies even when another pass has checked that spell.
- **M16 · Examine** Follow M1–M10. Each examined entry needs checked component evidence or an explicit use restriction. A missing record cannot establish absence. Remove withdrawn facts and retain the permission decision. The report gives a safe reason and next action for a restriction. Follow `gaps` for every outstanding part. Silence about consumption stays open even when a separate source offers an interpretation.
- **M17 · Close** Read the evidence and actions before setting `status` to `closed`. Run the command again and then `mise run editorial:check`. The selection stores no counts or copies of facts. Only confirmed values, confirmed absences and established inapplicability settle required parts. A changed comparison needs a fresh check. Closing this pass changes no transcription, other property, collection coverage or application support.

The [synthetic example](../specs/features/rule-properties.md#acceptance-criteria) selects four variants, examines three and settles two. Coastal Flare requires one lens worth at least 7 GP and expressly keeps it after use. The harbour signal requires no material. The expedition spell and insert H disagree on the brass hook minimum. The Field Guide ward awaits a clearer copy in this pass. Extra citations leave the counts unchanged.

## Check equipment weight

The [synthetic observations](weight.yaml) cover the [equipment exception](../specs/features/rule-properties.md#acceptance-criteria). In the English _Field Guide_ on page 16, four signal rods form one set. The set weighs 2 lb without its case and 3 lb with it. The next cell provides no weight for the whistle.

```sh
mise run editorial:check parts guide-v1-en-rods
mise run editorial:check assignment guide-v1-en-rods rods
mise run editorial:check weight v-signal-rods
```

- **G6 · Identify** Use `equipment` for the bounded inventory item, concept and variant. Follow the [original comparison](#identify-an-original-spell) for the entry in the first data row. Include the table and the cell below as context in the complete inventory. End the equipment definition before the second row. Assess `weight` separately for the exact `table` and `cell`, including the case note and the adjacent blank. Compare directly with the original without copying wording.
- **G7 · Read the headings** Check the caption, unit heading and row quantity (`condition`) with the weight cell. Record `unit: lb`. For `quantity.kind` use `item` for one piece, `set` for a set or `quantity` for a specified number of individual items. The last two require a positive integer `count`. Compare the basis as well as the number. The first weight applies to the whole set.
- **G8 · Check each configuration** Record separate amounts and review references under `withoutCase` and `withCase`. Only the latter cites the footnote by `noteOrder`. Require its exact cell target. Under `adjacent`, cite the neighboring cell, give the reason for the gap and say what evidence is needed. This observation establishes no weight or exception there.
- **G9 · Recheck** Start each `basis` with `pending`. Run the weight command. Record each reported digest only after verifying that claim against the original. A changed note requires a new comparison of the cased weight. Update the inventory comparison first if the position changed. A stale claim returns `unverified` and exit code 1. Independent findings remain available. A documented blank returns `unknown` and passes the check. Run the general check after updating the file.
- **G10 · Illegible heading** When the unit heading is present but unreadable, replace `unit: lb` with a `unit` record containing `status: unknown`, `reason` and `needed`. Recheck both configurations. The direct weight report shows `unitGap` after the first current comparison. Each checked observation has status `unknown`. Coverage requires both comparisons. Omitting the unit or entering zero is invalid.

## Capture an independent paragraph

The [source text workflow](../specs/features/source-texts.md) starts with one self-contained paragraph. Use only simulated decisions and synthetic wording here. The checked-in example still blocks storage. Run the first command before preparing any input. The second command illustrates the input format in PowerShell and should fail on the checked-in example.

```powershell
mise run editorial:check draft guide-v1-en-lantern ward
'{"wording":"The lantern shines.","changes":"No changes"}' | mise run editorial:capture guide-v1-en-lantern ward opening
```

- **H1 · Locate** In `excerptParts`, match `entry` to a single inventory position by parent, sibling order, kind and exact locator. The approved page must cover that entire position. Record the approved position independently in `excerptApproval.parts[].entry` when granting approval. A changed or missing position blocks draft capture even on the same page. Assessments without inventory links still support the separate excerpt check. Keep the same part ID tied to the same material. Record a safe editorial explanation in `context` when the paragraph stands alone. Link an applicable erratum by ID in `correction` only on the affected part. The example links the duration correction to the table.
- **H2 · Inspect** The `draft` report lists the complete inventory in reading order. Read `blockers` for standalone capture and check `unmatched` for missing links. Only a linked paragraph directly under the selected item with independent context and no blockers can proceed on its own. A missing note approval appears on the note. The table and spell stay open even when the opening paragraph is available.
- **H3 · Capture** Verify the current terms and approval for the exact part. Pass one JSON object on standard input with original `wording` and an explicit `changes` notice, including when nothing changed. The command checks the current source file before writing. It creates `editorial/drafts/<scope>.<part>.json` once, with the original copy, inventory position, credit, terms, decision and approval. Only [explicit revisions](#resume-a-comparison) replace drafts. Review the generated credit against the notice. Keep corrections separate from the wording.
- **H4 · Reopen** Repeat the first command to read permitted drafts with their citations. Run `mise run editorial:check` to check all saved drafts without printing their wording. Missing evidence, changed permission or a mismatched citation prevents disclosure and identifies the affected record. Correct the reported evidence and repeat the check. The editor must compare the text and its context with the original. No draft establishes verified wording or publication rights.
- **H5 · Reproduce** Run `mise run editorial:test` to simulate resolved storage and partial approval in temporary copies. The tests reopen the saved paragraph in fresh processes and try the unapproved footnote, neighboring spell and different version. The repository example retains its disputed notice.

## Compare a complete spell

Use the [synthetic exercise](../scripts/editorial/wording.test.ts) to reproduce the entire process with `mise run editorial:test`. The checked-in assessment still blocks capture. Work only with synthetic text and a separate copy of the assessment for this exercise.

- **W1 · Prepare** Confirm the inventory range and resolve storage in the simulation. Under one approval, name every position in the spell from its heading through the last footnote. Use the spell and table positions for their headings on the first page of each. Approve the contents separately, including the caption, column headings with units, row heading or condition, value and note. Keep the chapter as context. Check `inRangeBlockers` for each position with `mise run editorial:check draft <scope> <item>`. The separate `blockers` list applies to standalone capture.
- **W2 · Capture** Reuse any existing independent paragraph. For each remaining approved position, send the same JSON as in H3 to `mise run editorial:capture <scope> <item> <part> --in-range`. Preserve original punctuation, paragraphs, Markdown lists and emphasis in `wording`. Record a joined page break in `changes`. Keep errata in the linked evidence and translations, paraphrases and interpretations outside the transcription. Dependent drafts remain hidden in the range report until all parts are present. For a restricted note, leave the position open. Check its approval again before supplying it.
- **W3 · Compare** Check the credits, changes and corrections against the original and applicable notices. Independently record observations in reading order. Send a JSON object with the editorial log reference `ref`, exact `scope`, original `copyRef` and ordered array `examined` to `mise run editorial:compare <scope> <item>` on standard input. Each observation contains `part`, `parent`, `page`, `kind`, `wording` and any inventoried `cell` or `qualifies`. Compare the note with its actual cell even across pages. A successful comparison creates or updates `editorial/drafts/<scope>.json` with a reference and evidence for each position. Keep the record and drafts together. Only the editor can establish that the observations reflect the source.
- **W4 · Reopen** Repeat the draft command. Only a matching comparison yields `verified` for the English spell. Read the duration together with the condition, units and footnote under the same table and cell. The publication remains open. A different language needs its own assessment. The general check validates all comparisons without printing the text. If a check fails, preserve earlier evidence in version control and revisit the indicated part before recording a new comparison.
- **W5 · Isolation** The exercise builds package A in a temporary directory immediately before capture and after reopening. It compares the JSON bytes directly and requires no German placeholder. Run `mise run builder:test` for the separate fixed reference.

## Resume a comparison

Use the [synthetic spell exercise](../scripts/editorial/wording.test.ts) with simulated decisions. Preserve earlier evidence in version control before updating it. The checked-in source still blocks storage.

- **R1 · Locate** Run `mise run editorial:check resume <scope> <item>`. It reports each position in order without revealing wording. Read `reviewRef` for the last comparison, `reason` for a pending check or restriction and `gap` for an unresolved observation. A successful report can include blocked or stale positions. Only `completeness: verified` confirms the entire selected spell in the reported language. The stricter `draft` and general checks reject stale comparisons and invalid evidence.
- **R2 · Record a gap** For an illegible value, omit its draft and observation. Include `"gaps": [{"part":"duration","reason":"Blurred digit","needed":"Clear image of copy 17, page 9"}]` in the comparison input from W3. The inventory identifies the table, page and cell. Give every missing position its own safe editorial explanation. Never guess or claim absence. Set `workPackage` to `closed` to finish this pass with the named gaps. It defaults to `open` on a new pass. Text completeness stays open until every position has a current comparison.
- **R3 · Fill** Check the precise copy and current permission. Capture the missing part once as in W2. Supply a fresh comparison reference and just the outstanding observations in reading order. Retain the same scope and original. Each unchanged position keeps its previous reference. Read the verified result with `draft` to check the duration together with its units, condition and note.
- **R4 · Correct** Use `mise run editorial:capture <scope> <item> <part> --revise` with the H3 input for each correction. The command checks permission again, retains the position and capture mode, renews applicable evidence and increments `edit`. Even restoring the earlier text requires another comparison. Avoid hand-editing draft files. A byte-for-byte restoration outside this workflow leaves no detectable edit history. Compare again as in R3. A mismatch leaves the previous record intact.
- **R5 · Reassess** A revised correction linked to the table requires checking the table and its contents. A change to the shared source basis affects the range. Resolve disputed storage or an unmatched approval before using the affected wording. After a new decision, review the obligations and renew affected drafts with R4. Earlier comparisons cannot authorize use.
