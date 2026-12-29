# C · Compendium authoring

[MIR-C](../epics.md#c--compendium-authoring) serves the editor who maintains published rules through Codex. The [concept](../concepts/compendium-authoring.md) follows a question about `Bless` from the source to a rule package. Each feature describes an outcome the editor can use independently. The order below carries no release commitment.

## Sources and coverage

The first [editorial specifications](../../specs/README.md#compendium-authoring) cover [source assessment (MIR-116)](../../specs/features/source-assessment.md), [publication inventory (MIR-121)](../../specs/features/publication-inventory.md) and [source texts (MIR-122)](../../specs/features/source-texts.md). One bounded section in one language is enough to complete this workflow.

Use [Concepts and variants (MIR-124)](../../specs/features/concepts-and-variants.md) to establish which occurrences describe the same rule and when an apparent match must stay open.

Use the [bilingual glossary (MIR-125)](../../specs/features/bilingual-glossary.md) to check which names apply to a concept or variant in each language and distinguish unrelated meanings of the same name.

| Feature                                                                 | Name                      | Editorial outcome                                                                                                                                                                         |
| ----------------------------------------------------------------------- | ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [MIR-116](../../planning/Features/MIR-116-source-assessment.md)         | Source assessment         | Decide what a source can support, for which uses and under what terms. Record provenance, reliability, currency, attribution, restrictions and value, including a decision to exclude it. |
| [MIR-121](../../planning/Features/MIR-121-publication-inventory.md)     | Publication inventory     | Identify the expected contents of one version in one language, with their structure and locations, before transcribing them.                                                              |
| [MIR-117](../../planning/Features/MIR-117-limited-catalogue-entries.md) | Limited catalogue entries | Identify an official option using only permitted facts and references. A catalogue entry can be complete for this purpose while the wording remains unavailable.                          |
| [MIR-122](../../planning/Features/MIR-122-source-texts.md)              | Source texts              | Preserve permitted wording, tables, examples and their context in one language. Other languages can follow independently.                                                                 |
| [MIR-123](../../planning/Features/MIR-123-language-alignment.md)        | Language alignment        | Match official language versions of the same material and flag differences with evidence from both.                                                                                       |
| [MIR-124](../../planning/Features/MIR-124-concepts-and-variants.md)     | Concepts and variants     | Group related variants, distinguish revisions and recognise when multiple publications support the same variant.                                                                          |
| [MIR-125](../../planning/Features/MIR-125-bilingual-glossary.md)        | Bilingual glossary        | Connect current, historical and alternative terms in both languages to the concepts already maintained.                                                                                   |
| [MIR-126](../../planning/Features/MIR-126-rule-references.md)           | Rule references           | Connect a rule to the terms, rules and passages it cites. Distinguish a general reference from a fixed target.                                                                            |
| [MIR-133](../../planning/Features/MIR-133-editorial-translations.md)    | Editorial translations    | Fill a language gap with a reviewed translation from a permitted original. Keep its origin and the status of the official wording visible.                                                |

## Deeper understanding

Use [Rule properties (MIR-127)](../../specs/features/rule-properties.md) to trace a value or requirement to a particular variant and the evidence for its conditions and exceptions.

| Feature                                                           | Name                | Editorial outcome                                                                                                                                                   |
| ----------------------------------------------------------------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [MIR-127](../../planning/Features/MIR-127-rule-properties.md)     | Rule properties     | Identify properties such as targets, material requirements or equipment weights, including units, conditions and exceptions.                                        |
| [MIR-131](../../planning/Features/MIR-131-rule-interactions.md)   | Rule interactions   | Explain what follows when rules apply together. Distinguish an official clarification from an editorial conclusion and show the supporting passages.                |
| [MIR-132](../../planning/Features/MIR-132-short-descriptions.md)  | Short descriptions  | Give readers concise German and English explanations where they help at the table. Preserve access to qualifications in the source.                                 |
| [MIR-118](../../planning/Features/MIR-118-supported-mechanics.md) | Supported mechanics | Describe a rule's choices, costs, conditions and effects for mechanics Mira already supports. Identify unsupported behaviour without holding up editorial coverage. |

## Review and maintenance

| Feature                                                                 | Name                      | Editorial outcome                                                                                                                                                                           |
| ----------------------------------------------------------------------- | ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [MIR-128](../../planning/Features/MIR-128-coverage-assessment.md)       | Coverage assessment       | Compare the inventory with what is covered, what has been established editorially and what Mira can display or apply. Identify gaps by language and content type.                           |
| [MIR-134](../../planning/Features/MIR-134-quality-review.md)            | Quality review            | Check accuracy and consistency independently of coverage. Find duplicates, unsupported conclusions, incorrect values, mistranslations and broken references.                                |
| [MIR-129](../../planning/Features/MIR-129-source-updates.md)            | Source updates            | Reconcile a new edition, revision or official correction with existing work. Preserve reviewed decisions where their basis still holds.                                                     |
| [MIR-135](../../planning/Features/MIR-135-corrections-and-follow-up.md) | Corrections and follow-up | Correct an editorial mistake or resolve a recorded uncertainty when better evidence becomes available, even if the publication has not changed.                                             |
| [MIR-114](../../planning/Features/MIR-114-impact-assessment.md)         | Impact assessment         | Identify affected entries and dependent claims before adopting a change. Distinguish changes in wording from changes that could affect play.                                                |
| [MIR-119](../../planning/Features/MIR-119-collection-comparison.md)     | Collection comparison     | Compare any two proposed or published collections of material. See additions, omissions and differences in wording, evidence and mechanical support without adopting either.                |
| [MIR-120](../../planning/Features/MIR-120-retirement-and-succession.md) | Retirement and succession | Explain why an entry should leave future collections, identify affected references and name a successor where appropriate. Preserve identity without silently redirecting existing choices. |

## Preparing material for Mira

| Feature                                                           | Name                | Editorial outcome                                                                                                                                                     |
| ----------------------------------------------------------------- | ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [MIR-130](../../planning/Features/MIR-130-package-selection.md)   | Package selection   | Assemble a coherent selection of reviewed, permitted content and check its required references. Inspect what is included and what remains outside before publication. |
| [MIR-115](../../planning/Features/MIR-115-package-publication.md) | Package publication | Publish an authorised selection as a distinct, immutable rule package version. Installation, activation and deployment are separate decisions.                        |

[Source policy](../operations.md#rules-and-sources) applies throughout. Editorial review accompanies every outcome. [Rule lookup](d-compendium-usage.md) covers reading, tracing evidence and comparing variants in Mira.
