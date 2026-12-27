# Writing Mira documentation

Write tracked documentation and instructions in English. Use German for replies and local planning. Keep working notes and migration tables under the ignored `docs/local/` directory. Link to the owning document with a relative path and a descriptive label. Use headings for navigation. Keep paths case-sensitive.

## Product IDs

Define planning identities and titles in YAML in the [product vault](../planning/README.md). Keep product context, scope and specification links in the [product index](epics.md), [feature overviews](features/) and [specifications](../specs/README.md). A feature record links to that scope and may name one owning epic and one planned release. Link vision points by heading.

| Kind            | Example     | Allocation                                                                   |
| --------------- | ----------- | ---------------------------------------------------------------------------- |
| Epic            | `MIR-A`     | Use letters from A to Z, then AA, AB and onward.                             |
| Feature         | `MIR-3`     | Count from 1 across Mira without leading zeros.                              |
| Feature task    | `MIR-3-001` | Count separately per feature, with at least three digits.                    |
| Standalone task | `MIR-T001`  | Count in a separate project sequence with at least three digits.             |
| Release         | `MIR-1.0.0` | Use the planned [product version](development/releases.md#product-versions). |

Name epic, feature and task files with their ID and a short English slug in kebab case. Release filenames use the ID alone. Use the complete ID in references and handoffs. Keep examples and historical identifiers in code spans. Keep local task definitions and dependencies in the ignored vault folder. Declare dependencies once under the task's `## Blocked by` heading.

Allocate the next value after the highest ever assigned in each sequence. Keep retired entries reserved. Preserve IDs when moving or reordering work. Numbers carry no priority. Earlier identifiers in historical records retain their original meaning.

## Stable references

Give independently cited requirements, rules, acceptance criteria and agent instructions one definition each. Use `^[A-Z]+-[0-9]+$`. Preserve the exact number, including leading zeroes, when moving a definition. Never reuse retired numbers.

| Kind                                          | Definition example                     |
| --------------------------------------------- | -------------------------------------- |
| Decision                                      | `id: ADR-0001` in the ADR front matter |
| Requirement                                   | `**REQ-042**`                          |
| Domain rule                                   | `**RULE-017**`                         |
| Acceptance criterion                          | `**AC-003**`                           |
| Repository, frontend and backend instructions | `**AG-1**`, `**FE-1**`, `**BE-1**`     |

Use bold for definitions only. Cite a definition in plain text, for example AG-1, or link its name to the owning section. Repeat references as needed. Use short unique labels within a list or table for local items. Keep local labels such as `a` or `step 2` outside the stable syntax. Write literal keys, fixture names such as `T02`, and syntax examples as inline or fenced code. Keep implementation status in the roadmap and procedures in development guides.
