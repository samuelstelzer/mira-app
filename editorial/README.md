# Trace a source for lookup

Use [sources.yaml](sources.yaml) to locate and assess a rule passage (MIR-116). Keep this file separate from [package inputs](../compendium/sources/). It contains synthetic metadata and simulated references. Use no excerpts.

After `mise run dependencies`, run these commands from the repository root.

```sh
mise run editorial:check
mise run editorial:test
```

## Read the result

The check prints a JSON report for each assessed scope. Find the matching `origin` in the YAML file, then look up its capture and evidence IDs there. Descriptive notes stay in the file. The tests repeat the check in fresh processes and exercise invalid records in temporary copies.

- **A1 · Scope** The English _Field Guide_ version 1 entry `guide-v1-en-lantern` covers _Lantern Ward_ in chapter 2 on pages 8–9. The next spell starts on page 9 outside this scope.
- **A2 · Lookup** Follow `from` on both indexes through `scan` to that single original. Read the `reason` on `index-old` to see why it misses the continuation. Use `index-current` to find the pages and check the scan against the original.
- **A3 · Authority** The `basis` contains the English original and correction `e1`. The translation and clarification have separate roles in `context`. Neither the transcript nor the two generated answers can override the correction. Follow `editorReview` to the question on `reply` about the conflicting printing.
- **A4 · Permission** The only purpose is `locate-and-assess`. Usefulness describes evidence value. All permissions remain open, including lookup, inventory, storage, translation and redistribution. Apply the [source policy](../docs/operations.md#rules-and-sources) separately.

## Record another assessment

Use a YAML list with one record per scoped English original. Keep IDs stable. Start with a lowercase ASCII letter and use up to 64 lowercase letters, digits or hyphens. Source IDs are unique across the file. Capture and evidence IDs share a namespace with their own original within each record. Give each field nonblank text except the two lists. Quote numbers and dates. Omit aliases and extra fields.

- **B1 · Original** Assign an `id` to this specific copy and passage. Identify the publication, issuer, version, language (`en`) and location. Record the rules edition, publication date and revision separately. Include retrievable references to the copy and terms. A changed scope requires a new identity.
- **B2 · Captures** Record at least one path. Set `from` to the original or another capture in the same record. Describe the method, changes, limits, currency, reliability and work saved. Explain every `useful` or `excluded` result.
- **B3 · Evidence** Use an empty list if there is no additional evidence. For each item give a reference, contribution and role as in the example. Set `appliesTo` to the exact source ID after checking applicability. Record only applicable official corrections as `erratum`. Add a `question` for editorial review. A `conflictsWith` link to the original or another evidence item requires a question.

Invalid input exits with status 1 and reports the file, zero-based record path and failed condition, or a line for YAML syntax errors and unsupported aliases. Repair the indicated field and rerun. The checker verifies structure, relationships and recorded scope. The editor must verify accuracy, applicability, conflicts and terms under the [shared editorial checks](../specs/features/source-assessment.md#shared-editorial-checks).
