# Writing Mira documentation

Write tracked documentation and instructions in English. Use German for replies and local planning. Keep working notes and migration tables under the ignored `docs/local/` directory. Link to the owning document with a relative path and a descriptive label. Use headings for navigation. Keep paths case-sensitive.

## Product IDs

Link vision points by heading. Define each epic once in the [product index](epics.md). Start its heading with the letter, as in `## B · Session mode`, then open the description with `**Epic B**`.

An epic can enter the index as a proposal while its concept is open. Link it to the vision and describe the intended outcome. Create its feature file only when there are features to define.

Define each feature once in the file for the epic that best matches its player outcome, for example [session mode](features/b-session-mode.md). Name the file `features/<lowercase-letter>-<epic-name>.md` in kebab case. In other epics that share the feature, cite its ID and link to its definition. Use [standalone features](features/standalone.md) for outcomes outside all epics. Use bold for definitions and plain text for citations. Keep examples in code spans.

| Kind       | Definition or example | Allocation                                                                                                                                                                          |
| ---------- | --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Epic       | `**Epic A**`          | Use uppercase letters from `A` to `Z`, then `AA`, `AB` through `AZ`, `BA` and so on. Include the word `Epic` when citing a letter.                                                  |
| Feature    | `**F001**`            | Count across the whole project from `F001` to `F999`, then `F1000` and beyond. Check every file in `docs/features/` before allocating a number.                                     |
| Local task | `F001-T01`            | Count separately per feature from `T01` to `T99`, then `T100` and beyond. Use the full ID in local filenames and handoffs. Keep task definitions and dependencies in ignored files. |

Allocate the next value after the highest assigned in each sequence. Keep retired entries reserved. Preserve IDs when moving or reordering work. Numbers carry no priority. Keep existing local task names and historical discussion labels separate from these sequences.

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
