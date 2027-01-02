---
id: ADR-0052
status: accepted
date: 2026-12-29
---

# Confirmed stack corrections

## Context

A corrected total can equal a later edit on another device. Even deleting the stack cannot tell the browser whether its own request succeeded. The [save contract](../../specs/features/read.md#changes-during-refresh) requires an answer across restarts.

## Decision

Give plain stackable items an opaque basis derived from the owner, character, rule context and revision, item identity, revision and quantity, and resolved definition including its origin and selected version or local revision. Keep character metadata out of the response. Leave unrelated character changes independent.

Under the [verified session](0047-session-return.md), resolve the character before looking up an operation. In one repeatable-read transaction lock the session and record the outcome under the account and browser-generated operation UUID. Bind it to a fingerprint of the original character reference, item, basis and total. A matching receipt decides a repeated request even after removal. Reject reuse with different inputs. In the absence of a receipt, check the current snapshot before applying. Retry serialization or duplicate-key races from a fresh transaction. An aborted transaction leaves neither change nor receipt.

[Migration 0020](../../backend/infrastructure/database/migrations/0020_daffy_scourge.sql) grants the runtime item revision reads, receipt reads and inserts, and execution of one owner function with a fixed search path. The function locks the owned stack and its sources, checks stackability and flags, and changes only the quantity and metadata or removes the row. The runtime has no direct item write permission.

## Extension for stack additions

Keep the same confirmation, protected storage and transaction boundary for additions. Bind an addition to the amount and exact definition ID in a distinct fingerprint. For a new stack, bind the option basis to the owner, character, rule context and revision, origin and resolved definition including its version. A separate stack has no dependency on another copy's count. Give each new stack draft its own protected slot based on the original option basis. Keep that key local across reviews. Only send `new` as the item target for creation.

[Migration 0021](../../backend/infrastructure/database/migrations/0021_cooing_firelord.sql) lets the runtime read local names and call a separate owner function for insertion. It locks the character, context and selected source. Generate each new identity on the server and store it with the receipt in the same transaction. The receipt deliberately survives removal of the row. A replay can identify a creation without creating a replacement. Existing additions use the locked update function with the server-calculated total.

## Extension for individual copies

Use the same operation, basis and receipt for [individuals](../../specs/features/possessions.md#record-an-individual). [Migration 0022](../../backend/infrastructure/database/migrations/0022_receive_copy.sql) grants execution of a separate owner function that accepts no quantity. It locks the owned character, rule context and selected source, then inserts one unequipped, unattuned copy. Its definition remains shared. Keep the original kind of entry and the selected individual’s names, origin and edition in the protected draft. Compare them with the current option before explicit reapplication. If stackability changes, discard and select again.

## Extension for equipping a pair

Use the [equipment request](../../specs/features/equipment.md#save-and-recover) with an absolute desired state. Keep a distinct operation fingerprint including the equipment action, original character reference, item, basis and desired state. Reuse the account-scoped receipt table. A count request and an equipment request cannot claim one another's outcome or creation ID.

The opaque equipment basis binds each pair to the resolved species and speed contributors, including their copy IDs, revisions, equipment states, context and resolved definitions. [Migration 0023](../../backend/infrastructure/database/migrations/0023_set_equipped.sql) locks the inventory in copy order and checks ownership, context, quantity and definition before setting the flag. Only the changed row advances. Grant the runtime execution of the owner function alone.

[Migration 0024](../../backend/infrastructure/database/migrations/0024_armor_equipment.sql) replaces the same function and rejects a second active armor formula under the same ordered locks. A bonus alone adds to the active formula. The armor basis includes a personal armor adjustment and covers all armor contributors, resolved rules, base scores, origin and level choices affecting ability scores. Speed and armor have separate bases. Recompute the proposed values through [Character Mechanics](../../mechanics/character/index.ts) before saving. Keep the formula, ability contributions and additive bonuses attributable to the selected copies.

Keep speed and armor intents in independent sealed slots in the same protected inventory storage area. Retain the original speed key for pending operations. Restore only after a fresh permitted read. A pending operation blocks another dependent equipment change. It leaves independent equipment and stack changes available.

## Consequences

Retain receipts for delayed reconciliation. Each stores the operation identity, owner, fingerprint and outcome without the submitted count or character content. There is no expiry policy for receipts yet.

Before sending, replace the draft with the submitted operation under the [personal storage prefix](0043-sign-out.md), scoped by session, character and item. Seal the input and operation together with AES-GCM and a fresh random IV on each write. An immediate marker allows other tabs to warn before sign-out while encryption is pending. Wait for the sealed operation before sending. Keep the key from the authenticated sheet response in memory only. Derive it from a random, server-held account seed and the owner and character identities. Migration 0020 gives the runtime read access to that seed. It remains stable after both cookies expire.

Extend [session return](0047-session-return.md) to a browser restart with a lost session cookie. Only a verified return for the same account may carry these records forward. The previous session reference can preserve the binding during sign-in but grants no access. After the binding expires (48 hours from sign-in), keep the sealed work locked until successful authentication. In the sign-in transaction match the previous reference to a non-revoked session of that account before recording the return. A different account, explicit sign-out or suspension cannot establish that link. Clearing local storage loses drafts and the local identity of unconfirmed operations. Restore after a fresh permitted read. A new account, confirmed sign-out or loss of character access clears the corresponding records. Never automatically submit an unfinished or rejected draft. On an uncertain reply refresh and resubmit the same operation so the server can reconcile it atomically.
