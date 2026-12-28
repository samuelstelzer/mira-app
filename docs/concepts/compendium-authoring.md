---
owner: MIR-C
stage: documented
---

# Compendium authoring

A player asks whether casting `Bless` uses up the holy symbol. The editor needs to know which version the player chose, what the spell actually says and which other rules support the answer. The next group may ask the same question in German.

[MIR-C](../epics.md#c--compendium-authoring) prepares the published material behind [rule lookup](compendium-usage.md) and the [shared reference collection](../vision.md#remembering-the-game-together). The editor works exclusively through Codex in the Mira repository. Editorial tools, review decisions and progress reports stay outside the app. Players can use Mira independently of AI.

## Starting with a publication

The long-term goal is broad coverage of official 2014 and 2024 rules. The first measure is the English and German [System Reference Documents](../operations.md#rules-and-sources) (SRDs) 5.1 and 5.2.1. Questions from the group guide deeper work while the inventory grows. An early answer needs reliable evidence for that answer alone.

Before taking material from a source, the editor asks what it can establish and what uses are permitted. A third-party collection may save work after checks of provenance, rights, quality and practical value. Two copies derived from the same original count as one line of evidence. Record the publication, version, language, location, licence, required credit and changes separately from the means of capture.

The [source policy](../operations.md#rules-and-sources) currently allows only approved excerpts beyond synthetic examples. A useful outcome may be a catalogue reference with only permitted basic facts, including for material outside the SRDs. An official option remains official however little Mira can show.

The [inventory](../features/c-compendium-authoring.md#sources-and-coverage) follows each publication in its own order. Include chapters, identifiable rules, tables, explanatory passages, examples and footnotes in context. A table row or paragraph needs an identity of its own only when readers use or refer to it independently. The scaling paragraph belongs with the spell. Concentration merits a separate entry.

## One spell, two variants, four sources

The editor can finish the English text of a section before the German text is available. Matching translations, grouping variants, maintaining terminology and connecting references each yield a useful result independently.

| ID  | Variant | English and German evidence | What the editor can establish                                                                       |
| --- | ------- | --------------------------- | --------------------------------------------------------------------------------------------------- |
| EX1 | 2014    | SRD 5.1, pp. 122 and 181    | The spell names holy water and specifies no minimum value.                                          |
| EX2 | 2024    | SRD 5.2.1, pp. 113 and 173  | The spell requires a holy symbol worth at least 5 GP. The object and minimum value belong together. |

`Bless` and `Segnen` refer to the same concept. A language change keeps the selected variant. Several publications can support one variant, and one edition can contain several variants. Check meaning before grouping entries. Preserve the source wording and note meaningful differences, including the optional phrasing of the bonus in 2014 and the direct phrasing in 2024.

The English original with applicable official corrections governs each publication. Prefer a usable official translation. Where one is missing or its redistribution rights are unclear, a reviewed, labelled translation from a suitably licensed English original can fill the reading gap. It leaves the official text's coverage unchanged. Keep both origins identifiable if the official wording becomes usable later. For example, the German SRD 5.1 contains both a licence statement and a private-use notice. Its wording remains under review for redistribution.

## Establishing the answer

An entry or language citation covers facts stated together. Attach further evidence to the particular claim when sources differ, a correction matters or the conclusion depends on several rules. In the 2024 example the editor distinguishes three kinds of evidence.

| ID  | Evidence               | Contribution                                                                                                                                                                                                |
| --- | ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| EX3 | Spell description      | The minimum value is explicit. The description does not mention consumption.                                                                                                                                |
| EX4 | Official clarification | The 2024 Sage Advice Compendium explains when a material component is consumed.                                                                                                                             |
| EX5 | Editorial conclusion   | Applying the material rules on pp. 105–106 of the English SRD 5.2.1 to this spell shows that the symbol remains available. Its minimum value prevents substitution by an ordinary focus or component pouch. |

Review official clarifications systematically and associate them with the relevant rules and editions. Check permission for their wording separately. The original and its errata take precedence. Informal comments can prompt investigation. They cannot establish a ruling on their own.

A reference to concentration identifies a related rule. Explaining how rules interact requires a separate judgement. Cover explicit interactions systematically and investigate further combinations when useful. For instance, a death saving throw is a saving throw, so an active `Bless` can help. A total of 20 after the bonus does not turn the die into a natural 20. State which rules the conclusion assumes. Leave uncertain interactions in mixed editions visible.

[Readers](compendium-usage.md#how-do-we-know) can recognise the origin of a claim during ordinary reading and use MIR-55 to examine the reasoning. Preserve edition-specific references even when a general reference can lead to the active campaign rule during play.

## Finishing a useful piece of work

An [editorial work package](../glossary.md#rules-and-content) combines an outcome with a bounded scope. For example, the enduring area is spell rules, the wider aim is to understand material requirements, and a single review might cover first-level spells in one SRD. The inventory reveals useful boundaries as work progresses. An individual spell, a property across many spells or an interaction can each justify [deeper investigation](../features/c-compendium-authoring.md#deeper-understanding). Reviewing shared properties is especially useful for broad coverage. Maintain a fact once wherever possible.

The same approach applies to general rules, spells, classes and subclasses, species and backgrounds, feats and other options, equipment, magic items, creatures and reference tables. For a table, the editor keeps units, conditions and footnotes with the values they qualify. For a class, the editor records when a feature becomes available and what grants it.

Suppose the editor checks 300 spells. Of these, 245 have clear requirements, 40 need no material and 15 remain unresolved. All 300 have been examined. Only 285 answers are settled. The work can close with the reasons for the remaining gaps recorded and easy to revisit together. A gap does not automatically require a new work package.

[Assess coverage and quality separately](../features/c-compendium-authoring.md#review-and-maintenance). Use the properties appropriate to each kind of content and derive coverage where practical. Track source and language coverage, editorial completeness and application support separately. Distinguish unknown, confirmed absent, inapplicable, disputed, restricted and deferred information. A complete inventory can still contain mistakes.

Review effort follows risk. Codex can complete well-supported, checked work without personal approval of every fact. The editor examines unresolved conflicts, uncertain interpretations and samples. Agreement between AI outputs adds no evidence. Only coherent, checked and permitted portions are eligible for use. If the symbol's minimum value is unverified, avoid presenting a shortened requirement as complete. Permitted, checked source text can still stand alone.

## Keeping the collection trustworthy

Maintenance can accompany any piece of work or stand alone. A new source revision calls for comparison. An editorial error can be corrected even without a new revision. Preserve verified mappings, translations and corrections when revisiting a source. Recheck changed claims and their dependencies. A change to the material rules might affect the answer about consumption while leaving range untouched. A missing passage alone does not justify retiring an entry.

Compare candidate or published collections to see what changed. Assess consequences separately, including changes to supported effects. When retiring an entry, record why, which references depend on it and whether a successor exists. Respect restrictions on further distribution. Keep existing selections identifiable without silently substituting another variant. Exact reconstruction of every past session is outside the goal.

## Where editorial responsibility ends

The editor can [assemble a selection](../features/c-compendium-authoring.md#preparing-material-for-mira) and inspect it before deciding whether to publish a version. Completing editorial review grants no permission to import or publish. An authorised [rule package](../adr/0027-packages.md) can contain material from several editions. Publication leaves installation, activation, the application release and deployment separate.

- **A · Character management** explains effects on a character. The player decides whether to adopt changes affecting play for an independent character.
- **B · Session mode** applies actions and tracks effects. Editors can describe effects supported by [existing mechanics](../adr/0026-compendium.md). Prose never executes a rule. New behaviour belongs with the capability that uses it.
- **D · Compendium usage** lets readers find, compare and verify rules. An identified rule can remain usable manually when knowledge is incomplete.
- **H · Campaign management** gives the DM authority over campaign rules. Editorial improvements should reach readers automatically. Even a newly documented property requires deliberate adoption if it changes play. Publishing a package does not change a [bound rule context](../adr/0029-context.md).
- **I · Campaign chronicle** owns shared campaign knowledge. Private game material stays out of the published collection.
- **J · Homebrew** covers creating custom rules and content.

The [feature overview](../features/c-compendium-authoring.md) describes editorial goals. No sequence or delivery date follows from it. Complete coverage remains outside the [1.0.0 acceptance criteria](../development/releases.md#accepting-100). The approval of larger excerpts, suitability of specific third-party sources and retention of referenced versions remain open.
