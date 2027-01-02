# Glossary

## Product planning

The [vision](vision.md) describes the experience Mira aims to offer. A **product area** groups related user goals over the life of the product. A **product feature** delivers an independently useful outcome. Its primary area owns the definition. Other areas can link to it. Some features [stand alone](features/standalone.md). A specification makes its behavior testable. A **task** is a local, verifiable step through the layers needed for that outcome. See the [product index](epics.md) and [ID conventions](conventions.md#product-ids).

On a character sheet, a **feature** can also mean an ability granted by the game rules. Product IDs apply only to development work.

## Players and play

A **gaming group** is the people who play together. A **campaign** is the ongoing game they organise in Mira, with its own participants, characters, rules and history. The **party** is the group of characters adventuring together in the game world. [Campaign management](epics.md#h--campaign-management) covers participation and party organisation.

An **account** identifies one user and can own zero or more characters. Its **account profile** holds a display name and the roles player, Dungeon Master (DM), or both. These roles confer the same rights in 1.0.0. A **sign-in session** gives one browser access to the account until sign-out, expiry or revocation. See [accounts and access](concepts/accounts-and-access.md).

A **character** belongs to exactly one account and may later participate in a campaign. The read-only **character sheet** explains values. A **personal game session** records one evening with its own number, start time, last activity and starting state. It survives sign-out. A **finished session** keeps its selected end, play time and recorded end state separate from the current sheet. **Play time** counts active intervals between explicit pauses and resumes. It is independent of elapsed time in the game world. **Session mode** tracks the changing **game state** during play, including HP, supplies and uses. Unknown, empty and full are distinct.

A **spell slot** belongs to a rank. **Shared slots** combine qualifying spellcasting classes. **Pact Magic** has separate slots even at the same rank. A **balance** is the remaining count. A class table or the selected multiclass table determines capacity.

**Bloodied** is a visual hint when known current HP are below half maximum. It has no mechanical effect and is never persisted. **Initiative** on the sheet means the signed bonus. The rolled result belongs to the tracker. **Dark mode** is the active moon switch state. The sun indicates light mode. Mondwacht is the design for both.

An **item definition** describes a type. An **inventory entry** records ownership, quantity, instance properties and a unique definition reference. Planned **loot** becomes property upon award.

**Synchronization** reconciles local and server changes. A **backup** supports recovery of earlier data. A **revision** tracks record changes independently of a document's **schema version**.

A **draft** is input the player has not submitted. An **unconfirmed change** has been submitted, but Mira does not yet know whether the server saved it. A [refresh](../specs/features/read.md#request-states) reads the current state. It cannot by itself prove which operation caused a change. A [creation receipt](adr/0055-creation-recovery.md) records the outcome of one submitted first save for its owner.

## Rules and content

A [source assessment](../specs/features/source-assessment.md) records what a source can establish and which uses its terms permit. **Excerpt approval** is the editor's separate authorization to take wording from a specific range in one publication version and language.

A **capture path** traces a scan, index or other derivative back to the original. Multiple paths to the same original count as one line of evidence. The [editorial check](../editorial/README.md) distinguishes their value for lookup from authority over a rule.

A [publication inventory](../specs/features/publication-inventory.md) identifies expected material, its order and locations. A [source text](../specs/features/source-texts.md) preserves the permitted wording and context of an inventoried passage. A [source text draft](../editorial/README.md#capture-an-independent-paragraph) links a permitted passage to its evidence. A [verified source text](../editorial/README.md#compare-a-complete-spell) has a recorded comparison of its wording and structure against the original for that range and language.

A **publication** is a source with its own version and language editions. A **rule concept** groups related **variants**, such as the 2014 and 2024 versions of `Bless`. Each variant is a distinct rule option. An [assignment](../specs/features/concepts-and-variants.md) identifies which variant a particular occurrence describes. Translations and corrections of that option preserve its identity.

An [assignment question](../editorial/README.md#resume-an-uncertain-assignment) records a disputed passage, candidate variants and the evidence needed to decide. A **revision** changes an existing option within a documented scope and preserves the variant ID.

A [rule reference](../specs/features/rule-references.md) connects a mention to a term, rule or passage. A **general reference** identifies the intended meaning while leaving the applicable variant to context. A **fixed reference** preserves the source's explicit choice of edition, variant, rule revision or passage. An edition alone can leave several variants open.

A [rule property](../specs/features/rule-properties.md) describes a fact about a particular variant, such as a minimum material value or an item's weight. Its units, conditions and exceptions qualify the fact. Recording it does not apply an effect.

A variant can have an **alternative name** in current use or a **historical name** used in the past. [Name search](../specs/features/name-search.md#match-and-group-results) respects which variants each name describes.

An **editorial work package** is a bounded piece of [compendium authoring](concepts/compendium-authoring.md), such as reviewing the material requirements of one group of spells. It can close with documented gaps.

The **compendium** contains edited sources, localized texts, schemas and builder. A **collection** shares a namespace. A **rule package** is an immutable JSON version of a collection and can span editions. An **entry** is addressable by variant ID. Its **content hash** uses `SHA-256` over schema version and full domain data. Its ID and hash identify a revision. The **package checksum** covers all delivered JSON bytes including manifest and hashes with `SHA-256`.

An **entry schema** defines data and reference fields in TypeBox. A **PostgreSQL schema** groups database objects. A **rule** supplies parameters such as carrying factors. A **rule set** selects rules through typed references. A **rule context** combines selected versions, permitted custom definitions, rule set and replacements for a character or future campaign. **Homebrew** records UUID, revision and any template provenance. An **override** explains an exception to a rule or result.

**Mechanics** are pure TypeScript calculations for creatures and characters returning contributions and sources. An **ability** is one of six core scores. A **feature** is a trait or capability. A **feat** is a distinct option. An **effect** is a typed consequence of a source. Groups share conditions. A **modifier** changes a quantity. An ability modifier is the result calculated from a score.

A **grant** gives a feature, spell or effect under source-specific conditions and costs. Its key is unique across lists and levels of the immediate granting definition. An **acquisition** is one occurrence on a character. Stored occurrences have stable UUIDs. Derived grants follow definitions. A **choice** describes possible answers under a local key stable across renaming and reordering. A **selection** records the answer in its acquisition context.

A **spell source** is a grant with its own conditions and costs. Availability requires activity, matching preparation and a legal use at maximum capacities. A **resource pool** belongs to a source. A **hit die** belongs to one class. Each level in that class contributes one die of its size to the maximum. Track the remaining dice separately even when another class uses the same size. A binding connects a feature input to a pool.

The **character document** stores base values, origin, levels and decisions in JSONB and shares the row revision. **Origin** covers species, background, creation rules and decisions. Biography belongs to the profile. **Level history** orders identified levels. Count all for total level and matching entries for class level. **Progression** changes values at thresholds using the level specified by the mechanic.

## Application

An **internal link** identifies a typed target independently of URLs. A **backlink** leads to the referring note. The **BFF** (backend for frontend) assembles data for a view. A **port** describes a module's external dependency.

A **ViewModel** defines presentation data independently of game logic. The framework-free **frontend application layer** coordinates calculations and mapping. A **feature composable** connects queries, application and async view reactively. A **UI composable** handles presentation such as focus or translation independently of domain queries.
