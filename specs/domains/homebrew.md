# Homebrew

**RULE-020** Keep user definitions in PostgreSQL under exactly one independent character or campaign context. Use a UUID and increasing revision, without a dedicated collection or self-selected package version. Allow references to selected entries and custom definitions of the same context. The [compendium](compendium.md) must resolve without user data. Both origins use compatible structures and the same supported Mechanics.

**RULE-021** Copy a template once and retain provenance separately. For a compendium source record `sourceDefinitionId` and the content hash. Later template changes cannot change the copy. Reuse in another context requires an explicit copy with a new UUID and resolvable dependencies.

Before switching packages check direct and indirect requirements. An unresolved dependency blocks the switch and preserves the previous selection. A compatible change leaves custom revisions untouched. Schema migration is separate. A missing Moonbeam invalidates the shield. A missing historical shield template alone is harmless. Reject a matching ID in another context. Equipment state belongs to the [instance](inventory.md).

## Open questions

How should dependent custom definitions be copied? Custom classes, creation, copying and editing dialogs are outside the read-only sheet. See [rule selection](context.md).
