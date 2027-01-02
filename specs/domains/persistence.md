# Record boundaries

Use the [database design](../../docs/adr/0028-storage.md). Keep revisions independent from schema versions. Migrate data and format explicitly. Revisit normalization for independent ownership, revisions, rapid growth, cross-character queries, required relational integrity, frequent live updates or measured latency. Keep live session state separate. Its shape remains open.

## Character document

**RULE-100** In `app.characters` keep UUID `id`, unique required `rule_context_id`, text `name`, required JSONB `data`, integer `schema_version`, bigint `revision` and timezone-aware `created_at` and `updated_at` together. Changes to name and data share a revision. Keep the required `owner_id` reference to `app.accounts.id` and any future campaign relation outside JSON. Store base abilities, origin, ordered levels, selections, acquisitions, optional alignment, profile, [image IDs](media.md) and favorites. Never persist derived sheet totals.

Stable UUIDs identify level entries through corrections and reordering. The first level forbids both HP fields. All later entries require `hitPointRoll` and `hitPointRollAdjustment` under RULE-082. A partial history marks each unknown input explicitly with the string `unknown`. Omitting either field or sending null remains invalid. For a known fixed amount, set `hitPointMethod` to `fixed` and store the amount before modifiers in the existing numeric `hitPointRoll` field. Absence of the method preserves earlier rolls and gaps. Never mark an unknown amount as fixed. Check local uniqueness per target type and required references in the character context. Temporary indexes are allowed.

The optional `health` object records confirmed `current` and `temporary` HP as nonnegative safe integers. An absent balance is unknown. Preserve optional `temporaryExpiry` (`shortRest` or `longRest`) without inferring an expiry. The independent `hitPointBonus` object can supply positive permanent contributions `once` and `perLevel`. These optional fields share the existing character revision. Existing documents need no backfill. Never store a computed maximum or Bloodied.

Format 1 requires complete inputs. An optional `armorAdjustment` records a personal total or signed modifier and an optional source. Keep the calculated result out of the document. Format 2 is a closed document with `kind: "partial"` and `baseAbilities` containing only known positive integer scores. An empty score object is valid. Omit unknown origin, class history and HP. An explicit `recordedMaximum` is a personal input. In format 2 it requires `health.current` between zero and that value. Keep temporary HP independent. Preserve the recorded amount when filling historical gaps. When present in format 2, `levels` is a nonempty ordered list of stable UUIDs and class IDs. Only the first lacks gain fields. Later entries require both `hitPointRoll` and `hitPointRollAdjustment`, independently permitting the literal `unknown`. Keep format 1 selections attached to their levels on correction. Both formats can carry a known origin. Keep the chosen increases at the species for 2014 creation or at the background for 2024 creation. Omit unanswered selections. Store an optional supplemental origin feat ID at the older background. Resolve every chosen ID through the personal context. The format and discriminator must agree. Keep the [creation identity](../../docs/adr/0048-first-character.md) in the paired nullable columns `creation_id` and `creation_digest`. Existing rows have neither. The operation UUID is unique per owner. The [creation receipt](../../docs/adr/0055-creation-recovery.md) in `app.creation_receipts` binds owner and operation to the request fingerprint and final outcome. Only `saved` has a character UUID. Keep it as historical evidence even if the character disappears. `rules` and `conflict` prevent replay after rejection.

Both formats support optional `training` with stable individual `entries` and separate read-only `grants`. Keep `acquired` on the entry through later corrections. An omitted source is unknown. A grant requires a source. Compute [rank effects](../features/actions.md#training) from the current character.

Store [correction outcomes](../../docs/adr/0056-character-corrections.md) in `app.correction_receipts` under owner and operation. Bind the fingerprint to the target, original basis and exact change. A distinct document update increments the character revision once.

**RULE-101** Store `selections` as objects keyed by exact local camelCase keys. Preserve scope. Use `origin.selections` for creation supplements, `origin.species.selections` for lineage and `origin.background.selections` for Guide's `abilityScoreIncrease` of two Dexterity and one Wisdom. The fourth-level increase of one each remains separate. In either format a ranger can record `selections.feat` on the fourth ranger level. Keep its acquisition UUID when correcting the distribution. A targeted empty distribution clears the answer. Omitting the change preserves it. Class answers and fixed acquisitions belong to their granting level. Store the subclass ID in `selections.subclass` at choice time. The synthetic ranger level three uses `selections.technique` for the class and `subclass.selections.technique` for the reaction. Warden grants Sylvan and offers ward, Mirror offers reflect under the same reaction label, Scout grants exploration. Changing the subclass reopens its reaction choice. Keep subclass answers and acquisitions in `subclass.selections` and `subclass.acquisitions`, even when keys coincide.

A selection has no separate ID, timestamp or editor metadata. A chosen feat or feature is itself the answer, with a stable acquisition UUID per occurrence, including in arrays. Nest its own choices inside it. Distinguish `origin.selections.originFeat.selections.spellcastingAbility` from a fixed background grant under `origin.background.acquisitions.originFeat`. Store a fixed grant once under `acquisitions` when individual decisions, state, tracked pools or stable references require it. Derive stateless passive features, ordinary Darkvision and automatic initiative bonuses. Keep edit-event identity separate and open.

## Source-specific favorites

**RULE-102** A `favoriteSpells` entry holds `spellId` and typed `source` with `grantKey` plus `classId`, `subclassId`, `speciesId`, `itemId` or a feat or feature `acquisitionId`. No grant UUID is needed. A shield can grant Moonbeam by Wisdom and separately at fixed DC 17. Starring `moonbeamFixed` leaves `moonbeamWisdom` unchanged. Alternative costs share one marker.

**Proposed** For nested grants add `source.featurePath` of ordered intermediate feature keys relative to the concrete source or stored acquisition. Distinguish `moonBlessing → moonMagic` and `nightWard → moonMagic` even if both end at `moonbeam`. Omit for direct grants. Reject missing or ambiguous steps and mismatched spell IDs. Never fall back to order, names or another grant. Inactivity alone preserves the marker.

## Independent rows

**RULE-103** Use a distinct UUID and revision per item or stack. Require exactly one reference to `compendium.entry_identities` by text or `homebrew.entries` by UUID, resolved as an item in the current context. Never add template effects to the copied definition again.

**Proposed item fields** Extend `app.items` with character, positive integer quantity, equipped, attuned, optional custom name and at most one direct `container_id` or `storage_location_id`. Neither means directly carried. Each storage location has ID, character and name. Validate individual quantity one, same-character parents and locations, container capability and acyclic containment. Reject future invalid moves without partial writes. Derive carrying, weight and effects. Keep mastery selection at its source.

**Proposed backlink implementation** Give each `app.notes` record its own UUID, character, revision, timestamps and versioned editor-independent JSONB with [note fields](notes.md), sections, embedded links and separate linked content. Relationships and organizations use stable UUIDs. Derive backlinks in the frontend application from the shared snapshot using target type and identity, never an item's definition ID.

Use shared Drizzle columns for item and custom definition metadata. Assign timestamps server-side. Atomically increment revision and update modification time for each actual change. Use revision for future conflict detection. Recalculation leaves metadata untouched.

### Independent selections example

```json
{
  "selections": {
    "skillProficiency": "core:skill:survival"
  },
  "subclass": {
    "selections": {
      "skillProficiency": "core:skill:perception"
    }
  }
}
```

### Subclass choice example

```json
{
  "classId": "core:class:ranger:2024",
  "selections": {
    "subclass": "core:subclass:hunter:2024"
  }
}
```

### Favorite by grant example

```json
{
  "favoriteSpells": [
    {
      "spellId": "core:spell:moonbeam:2024",
      "source": {
        "type": "item",
        "itemId": "16f4cb2c-c814-45a6-8886-37c3a92fbdaa",
        "grantKey": "moonbeamFixed"
      }
    }
  ]
}
```
