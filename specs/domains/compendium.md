# Compendium

## Source identity

**RULE-110** Keep general definitions in Git under [sources](../../compendium/sources/). One addressable variant per JSON file. Only the builder derives identity from `namespace/type/slug[/edition].json`, e.g. `core:class:ranger:2024` or `core:damage-type:fire`. Omit redundant IDs in authored data. Validate unique English kebab-case segments without UUIDs. Allocate a free key such as `moon-shield-2` on collision. A numeric suffix in a slug does not imply an edition. Preserve keys across translations and renames. Migrate references explicitly when changing keys. Never merge unrelated imports by spelling alone.

Keep 2014 and 2024 variants individually addressable. No mandatory shared variant ID. Treat IDs as opaque outside the build. Use explicit type, edition and origin. Published collections such as `core` are independent of dynamic [Homebrew](homebrew.md). [Editorial grouping](../features/concepts-and-variants.md) records related variants outside the package. A spell can carry a nonblank `data.conceptId` to document membership in a rule concept. Use a stable, globally distinct key for each concept. The key groups related variants of the same kind in [name search](../features/name-search.md). It identifies no particular variant and creates no citation edge. Omit it when the relationship is unknown. Additional collection management and path conventions for further variants remain open.

## Editorial content

A spell requires at least one nonblank name across its German and English translations. Either translation can supply a description independently of its name.

One optional sibling Markdown document per language and entry, e.g. `2024.de.md`, supplies the entire `data.translations.de.description`. Keep names, short descriptions, structured properties and citations alongside localized content. Headings, paragraphs, lists, tables, emphasis, links and exceptions are editorial. Reorganizing a heading changes content without granting an effect. Future articles, media and chapter navigation remain separate. Follow [source permissions](../../docs/operations.md#rules-and-sources).

**RULE-111** A publication entry owns year, optional `revision` and localized title and abbreviation. A citation has one `sources[].publicationId` and optional translated `page`, `section` and `url` for each edition of the publication. Different localized pages emit one reference. Keep target rules edition separate from publication year.

A spell citation can carry `notes` for that source. Each note identifies an official clarification (`clarification`), a summary (`summary`) or an editorial conclusion (`conclusion`), with a nonblank `credit` and separate German and English texts (`de`, `en`). Read these only with permission for both the content and that publication. Keep the published wording separate.

A citation may also carry a source-specific `notice` under the same content and publication permissions. Keep `rightsHolder` and `license` visible. Each language (`de`, `en`) supplies ordered text parts with optional explicit link targets (`url`). Preserve the wording, separators and attribution. Only set `allowCollapse` to true after confirming that the full notice may be folded for this use. A missing or false value keeps it visible.

A spell citation can document `recordedNames` for that variant. Each record requires a nonblank `name`, `language` (`de` or `en`), `kind` (`alternative` or `historical`) and explicit `access` (`public` or `restricted`). The builder omits restricted records before hashing. The importer rejects packages containing them. Only [name search](../features/name-search.md) exposes the matching record, subject to the entry's reading grant.

Describe editorial changes in translated `adaptation` text. Validate optional `adaptation.sourceId` at build time against the permitted sources. Reject unknown, ambiguous or wrong-type originals. At runtime show the explanation even if no link can resolve. Store provenance only in JSONB without foreign keys. A required relation to the same ID still requires separate validation.

## Entry contracts

**RULE-112** [Schema](../../compendium/schema/) owns TypeBox definitions for each entry type, static entry types, synchronous validation and extraction. Keep the [builder](../../compendium/builder/) separate. Compose shared translations, choices and effect groups directly into supported `data` fields. Keep identity, type, optional edition and origin metadata outside. Reuse the same domain schemas with different Homebrew metadata. A feat has its own schema without feature inheritance or a generic benefits wrapper. Give independent capabilities their own definitions. Embed simple modifiers, costs and parameters.

Use `x-mira-reference` to declare target type and relationship. Extract `targetId`, `expectedType` and `relationship` from validated structures. Resolve against the permitted set and persist required edges transactionally. A resource binding's explicit class ID is a reference. A local input key is not. Keep adapters responsible for converting to independent Mechanics types. Only the builder and [approved backend adapters](../../backend/AGENTS.md) consume schema exports. Test forbidden deep, reverse, type-only and transitive paths.

**RULE-113** Give each choice, grant and addressable component a stable local camelCase key. Ordering controls presentation only. All grants from one immediate owner share a namespace across levels, lists and groups. Subclasses, classes and nested features own separate namespaces. Distinguish repeated grants of the same target. Reject self replacement, ambiguous targets and cycles. Published keys cannot be reassigned. [Selections](persistence.md) use the exact same keys.

Validate `FeatureGrant` shape, key and `featureId` first. After resolution use the target mechanic to validate `parameters` and all [resource bindings](resources.md). Reject missing or wrongly typed values even when the object shape passes. Preserve concrete source identity through nested grants. Pass a sense ID and granted `rangeFeet` with source to Creature Mechanics. A range enhancement requires an existing sense. An ability is one of the six scores. A skill is an entry with its usual ability. Passive Perception references a skill explicitly.

A subclass points to one class through `data.classId`. Derive the reverse list from membership edges of selected package revisions and visible custom entries, excluding incidental class references. Model an edition adaptation as its own definition targeting the correct class. An armor definition uses the shared [armor parameters](mechanics.md#armor-initiative-and-movement). Item state stays with the instance.

## Package contract

**RULE-114** Validate `collection.json` separately at each namespace root. Match the directory name, require a text version and integer `schemaVersion` from 1 through 2147483647 at build and import. Emit `manifest` and nonempty `entries` in ascending full-ID order. Each entry contains ID, type, optional edition, data, manifest schema version and `contentHash`. Remove the last two technical fields before `isEntry` and `extractReferences`.

Serialize compact JSON without BOM via `JSON.stringify`. Sort object keys recursively by `UTF-16` code unit. Preserve array order. Compute lowercase hexadecimal `SHA-256` over compact `UTF-8` JSON of `data` and `schemaVersion` without terminal newline for each entry. Include translations and referenced IDs, excluding target content, timestamps, package version and generated metadata. Restoring content restores its hash. Check the complete artifact including final LF separately against the [reference checksum](../../compendium/fixtures/core-a.sha256).

**AC-020** Twice build the same sources in different enumeration orders. Expect identical IDs, hashes and bytes. Reorder nested keys without changing hashes. Change array order, a translation or schema version and expect a new revision. Changing only target content must preserve the referring entry's hash.

## Installation and release

Store installed `packages` by namespace and version. Separate `entry_identities` (ID, type, edition) from immutable `entry_versions` (ID and content hash) and `package_entries` (one revision per included identity). Reuse identical revisions across packages. Required outgoing `entry_references` belong to the source version and target identities. Corresponding custom edges reference one allowed origin. Keep derived relationships consistent with JSON. Resolve through the backend port from PostgreSQL without a second file catalog or standalone compendium API.

**AC-021** Migrate an empty database. Import, seed and repeat without duplicates or mutations. Reject changed bytes at the same version even with identical entry hashes. Fail after inserting entries and an edge and verify complete rollback. Verify a runtime reader cannot install. Two contexts pointing to different Moonbeam revisions must resolve their own shields correctly. Installing another version changes neither [selection](context.md) nor Homebrew revision. Reject required targets absent from the selected version, of the wrong type or outside the context.

Before advancing a released collection compare added and removed IDs, hashes and release-relevant metadata against the predecessor locally and later in CI. Reuse unchanged versions. Publish changed content under an explicitly increased version. Drafts may change without bumping, but block release before merge in that case. Warn for a version-only bump. Reject checksum conflicts at publication and import. Historical retention, dependency checks and reference validation precede interactive switching.

### Skill ability example

```json
{
  "ability": "wisdom",
  "translations": {
    "de": { "name": "Wahrnehmung" },
    "en": { "name": "Perception" }
  }
}
```

### Subclass membership example

```json
{
  "classId": "core:class:ranger:2024"
}
```

### Ability choice example

```json
{
  "key": "abilityScoreIncrease",
  "type": "abilityScoreIncrease",
  "abilities": ["dexterity", "constitution", "wisdom"],
  "allowedDistributions": [
    [2, 1],
    [1, 1, 1]
  ]
}
```

### Grant replacement example

```json
{
  "key": "moonPath",
  "featureId": "core:feature:moon-path",
  "replaces": "rangerKnowledge"
}
```

### Typed modifier example

```json
{
  "type": "modifier",
  "target": {
    "type": "senseRange",
    "senseId": "core:sense:darkvision"
  },
  "operation": "add",
  "value": 30
}
```

### Publication example

```json
{
  "year": 2014,
  "translations": {
    "en": { "name": "Player's Handbook", "abbreviation": "PHB" },
    "de": { "name": "Spielerhandbuch", "abbreviation": "SHB" }
  }
}
```

### Citation example

```json
{
  "sources": [
    { "publicationId": "core:publication:players-handbook-2014" }
  ]
}
```

### Localized locations example

```json
{
  "sources": [
    {
      "publicationId": "core:publication:example-handbook",
      "translations": {
        "de": { "page": 42, "section": "Klassen" },
        "en": { "page": 38, "section": "Classes" }
      }
    }
  ]
}
```

### Editorial adaptation example

```json
{
  "adaptation": {
    "sourceId": "core:subclass:example:2014",
    "translations": {
      "de": { "description": "Die Unterklasse gewährt das erste Merkmal auf Klassenstufe 3." },
      "en": { "description": "The subclass grants its first feature at class level 3." }
    }
  }
}
```
