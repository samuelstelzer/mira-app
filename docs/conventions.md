# Writing Mira documentation

Write tracked documentation and instructions in English. Use German for replies and local planning. Keep working notes and migration tables under the ignored `docs/local/` directory. Link to the owning document with a relative path and a descriptive label. Use headings for navigation. Keep paths case-sensitive.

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
