# Open and refresh a character

[Personal access](personal-access.md#resolve-access) determines which character may be opened.

## Snapshot

**REQ-050** On mount request `GET /api/character` with the verified session reference and an optional direct target. The [OpenAPI document](../openapi.json) defines the active fields and types. Use the same [character reference](../../docs/adr/0045-ownership.md) even after a rename. Read character, inventory, context and required definitions in one read-only repeatable-read transaction. Keep the character UUID, database metadata, current HP and computed totals private. Return only required definitions once. Use stable references unique within their target type.

Validate relational integrity, JSONB references and local identities during seed and read. Missing required definitions fail. Optional [provenance](../domains/compendium.md) and deleted [note targets](../domains/notes.md) have distinct fallback behavior. The frontend adapter validates nested mandatory inputs and maps them to independent types without invented defaults.

**AC-060** For the overview require `character`, `items` and `definitions`. Respect schema minima and safe integer bounds ±9,007,199,254,740,991. Check first and subsequent HP fields under RULE-082. A custom item definition uses a UUID without edition. A package definition uses entry ID and edition. Both support armor with optional bonus or movement bonus and an empty spell list. Reject conflicting armor under RULE-083.

As views expand, include creation rules, decisions and acquisitions, ordered level IDs, one copy per personal storage location, item names and direct locations, spell grants, preparation, favorites, costs and shared pools, optional profile fields and structured notes. Use [record boundaries](../domains/persistence.md) and load [images](../domains/media.md) separately. Update OpenAPI and consumers together.

## Request states

| Response                         | Meaning                                                                   |
| -------------------------------- | ------------------------------------------------------------------------- |
| 200                              | Validate the snapshot before showing it.                                  |
| 204                              | Confirm an empty account on ordinary entry only.                          |
| 401 with `session_changed`       | Hide personal data and stop reads for that session.                       |
| 404 with `character_missing`     | Clear the unavailable target. Offer return to the account.                |
| 409 with `selection_unavailable` | Explain that selection is unavailable.                                    |
| 503 with `source_unavailable`    | Distinguish source unavailability from a network failure.                 |
| 500 with `character_invalid`     | Report integrity failure for invalid data or unresolved required targets. |

**REQ-051** Distinguish `missing`, `network`, `unavailable`, `decode`, `contract` and `integrity`. Preserve cancellation separately. Distinguish initial loading from refresh. Keep existing data readable during refresh. Label the last valid result on technical failure and offer retry. Never render fictional values. Reopening and manual retry fetch immediately. Refresh on tab return or reconnection once 60 seconds have elapsed since the last attempt, including failures.

**AC-061** A direct detail URL requires one character request. Moving from inventory to spells to a nested detail and back reuses the data. Calculate once on first success and once per changed calculation input. Switching details, language or theme reuses the result. A new preview rank runs only preview logic. Reopening must read current data. Verify the [application boundaries](../../docs/development/sheet.md).
