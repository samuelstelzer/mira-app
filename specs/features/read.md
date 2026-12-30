# Open and refresh a character

## Snapshot

**REQ-050** On mount request `GET /api/character` without parameters. The [OpenAPI document](../openapi.json) defines the active fields and types. Select the configured synthetic character by internal UUID even after a rename. Read character, inventory, context and required definitions in one read-only repeatable-read transaction. Keep the character UUID, database metadata, current HP and computed totals private. Return only required definitions once. Use stable references unique within their target type.

Validate relational integrity, JSONB references and local identities during seed and read. Missing required definitions fail. Optional [provenance](../domains/compendium.md) and deleted [note targets](../domains/notes.md) have distinct fallback behavior. The frontend adapter validates nested mandatory inputs and maps them to independent types without invented defaults.

**AC-060** For the overview require `character`, `items` and `definitions`. Respect schema minima and safe integer bounds ±9,007,199,254,740,991. Check first and subsequent HP fields under RULE-082. A custom item definition uses a UUID without edition. A package definition uses entry ID and edition. Both support armor with optional bonus or movement bonus and an empty spell list. Reject conflicting armor under RULE-083.

For [spell lookup from the sheet](lookup-from-the-sheet.md), a granting level may include `selections.spells`. Each selection has a stable camelCase `grantKey`, the exact `spellId` and a boolean `prepared` flag. The level supplies the class ID. Reject duplicate grant keys within a class across levels. Include the class name and one definition per selected spell with its edition and localized names. Multiple grants share that definition.

A fixed feat `spellGrant` refers to an exact spell, a local key, a casting ability, a minimum total level and a maximum rank. It is always prepared and supplies one use per long rest. The acquisition ID comes from the chosen feat on the granting level. A [favorite](../domains/persistence.md) combines the exact spell ID and grant key with either the class ID or feat acquisition ID. Reject duplicate or unresolved favorites. Inactivity keeps the association.

For these ranked spells the class supplies a single `spellcasting` ability and a [slot table](../domains/resources.md) by class level. The selected rule set links a `proficiency` progression by total level. The optional spell `statistic` selects attack or save DC. Return these inputs without computed scores or remaining uses. A second casting class requires multiclass rules outside this example.

A ranked spell may supply `rankDice` with a positive base count, positive increment `perRank`, die `sides` and signed fixed `bonus`. Bound each count to one ninth of the maximum safe integer to keep ranks through nine exact. A feat may explicitly allow a slot instead of its free use with `slotAlternative: true`. The rank limit applies to both options. Rank and option are local to the grant and never part of a write request.

Include rank, localized school and citations when known. A missing rank is distinct from rank zero. Each citation references a required publication by `publicationId` and may include localized page, section or URL. Include each referenced publication once with its year and localized titles in the same snapshot. The internal descriptions under `translations` remain outside this response.

For material evidence, keep each statement with its citation in `sources[].material`. The English `wordingEn` is either original wording or an applicable official correction. A published German translation cannot override it. The cited publication must supply a nonblank `revision` on each quoted language's title. A clarification explains the English text without changing it. Keep editorial translation, summary and conclusion separate and optional. An explicit conclusion draws on this citation's English wording and any accompanying clarification. Never infer one or use the package version as a publication revision. A location URL is optional and its availability never determines whether an explanation can be read.

The optional `components` object carries [component requirements](../domains/spells.md#detail-and-preview) for the selected definition. Use `required`, `notRequired`, `unknown`, `disputed` or `restricted` for `verbal`, `somatic` and `material.status`. Only required material includes a localized `name`, a `minimumValue` and `consumption`. Supply either a positive safe integer in `goldPieces` or a single `status` of `notRequired`, `unknown`, `disputed` or `restricted` for the minimum. Consumption is `consumed`, `retained`, `unknown`, `disputed` or `restricted`. A status alone carries no underlying amount or private text. Only include wording approved for display in `components.displayWording`, with German and optional English text. Never derive it from a package description.

The optional `properties` block carries display-approved casting and effect information for one variant. Keep the complete set of fields in [OpenAPI](../openapi.json) when the block is present. Use booleans for known concentration and ritual flags. Other properties use German and optional English text or `none` for confirmed absence. Any field may instead say `unknown`, `disputed` or `restricted` without carrying a value. The optional two-column table supplies a localized caption, headings and at least one pair of cells. Render descriptions and formulas as plain text. Never copy internal Markdown into this response or evaluate a formula.

As views expand, include creation rules, decisions and acquisitions, ordered level IDs, one copy per personal storage location, item names and direct locations, favorites, costs and shared pools, optional profile fields and structured notes. Use [record boundaries](../domains/persistence.md) and load [images](../domains/media.md) separately. Update OpenAPI and consumers together.

## Request states

| Response                      | Meaning                                                                   |
| ----------------------------- | ------------------------------------------------------------------------- |
| 200                           | Validate the snapshot before showing it.                                  |
| 404 with `character_missing`  | Only this combination confirms absence. Clear prior data.                 |
| 503 with `source_unavailable` | Distinguish source unavailability from a network failure.                 |
| 500 with `character_invalid`  | Report integrity failure for invalid data or unresolved required targets. |

**REQ-051** Distinguish `missing`, `network`, `unavailable`, `decode`, `contract` and `integrity`. Preserve cancellation separately. Distinguish initial loading from refresh. Keep existing data readable during refresh. Label the last valid result on technical failure and offer retry. Never render fictional values. Reopening and manual retry fetch immediately. Refresh on tab return or reconnection once 60 seconds have elapsed since the last attempt, including failures.

**AC-061** A direct detail URL requires one character request. Moving from inventory to spells to a nested detail and back reuses the data. Calculate once on first success and once per changed calculation input. Switching details, language or theme reuses the result. A new preview rank runs only preview logic. Reopening must read current data. Verify the [application boundaries](../../docs/development/sheet.md).
