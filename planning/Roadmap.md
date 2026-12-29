# Mira roadmap

The [product vision](../docs/vision.md) describes how play, preparation and shared history could fit together. The [product index](../docs/epics.md) groups features by player outcome. This roadmap tracks delivery.

## Available locally

The [read-only sheet](../specs/README.md) opens a synthetic character. A reproducible compendium build, migration, transactional import, seed and resolution through the backend port precede the browser path. Test each real module boundary as it appears. Vue calculates the overview from inputs returned by Fastify and PostgreSQL. Independent seeds vary equipment, health and Dexterity. Storybook covers isolated states.

## Next, in delivery order

Extend Storybook and Playwright with each step. Each row gives the prerequisite and the first visible result. Keep foundations as small as the first consumer permits.

| Step                                                     | Depends on                                         | Result                                                                                                            |
| -------------------------------------------------------- | -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| [Navigation (MIR-3)](Features/MIR-3-sheet-navigation.md) | Overview and boots                                 | Follow walking speed to the equipped pair and back.                                                               |
| Character details                                        | Overview                                           | Explain levels, multiclassing and hit dice.                                                                       |
| Training                                                 | Navigation and proficiency ranks                   | Show saves, skills, passive perception and other training.                                                        |
| Features                                                 | Navigation and proficiency bonus                   | Explain grants, costs and maximum uses.                                                                           |
| Inventory                                                | Navigation and ownership                           | Inspect containers, wealth, weight and attunement.                                                                |
| Equipment effects                                        | Navigation, item state and effect groups           | Trace bonuses through abilities to dependent values.                                                              |
| Spells                                                   | Navigation, grants, pools and activity             | Compare sources, slots and previews.                                                                              |
| Attacks                                                  | Navigation, weapons, profiles and available spells | Compare legal attack variants.                                                                                    |
| Profile                                                  | Overview and navigation                            | Read personality, biography and relationships.                                                                    |
| Notes                                                    | Navigation and target records such as Oda          | Search, filter and follow links both ways.                                                                        |
| Complete sheet                                           | All preceding results                              | Verify 14 areas, 12 user goals and eight views together, including the original visible overview and error cases. |

## First regular evening

The [first stable release](Releases/MIR-1.0.0.md) needs one player to replace paper for a [complete regular session online](../docs/development/releases.md#accepting-100). The complete read-only sheet above has a wider scope. Use the following dependencies to reach a playable evening without waiting for every view. Each step describes a result to verify.

**R1 · Prepare one owned character.** Verify [private access](../docs/product.md#player-management) and ownership on every read and change (AC-005). From an empty account, [enter an existing character](../docs/features/a-character-management.md#first-release--getting-a-character-ready) at any level, keep unknowns and explain calculated values, selected editions and house rules. [Prepare equipment, spells and resources](../docs/features/a-character-management.md#first-release--preparing-for-play-and-keeping-a-record). Set remaining values directly (MIR-107) without starting a session. Reopen the saved sheet on a second device.

**R2 · Prove continuity.** As soon as an authorised sheet exists, [start, pause, resume and finish](../specs/features/personal-session.md) an evening without actions. This can proceed alongside manual entry. On the phone, check the play overview and manual focus switch. A pause or finish grants no rest. Keep the recorded end separate from later corrections and compare it with the next start.

**R3 · Connect the first actions.** With a saved stack and an active session, [consume one potion](../docs/product.md#synthetic-acceptance-scenarios) and lose the reply. Verify the count after retry, reload and sign-in elsewhere (AC-001). Resolve the pending use before finishing (AC-107). With health and pool values available, independently verify [damage and healing, spell slots and limited uses](../docs/features/b-session-mode.md#feature-boundaries) (AC-006). Check [short and long rests](../docs/features/b-session-mode.md#spending-resources-and-resting) together once the affected values can change.

**R4 · Exercise interruptions throughout.** Keep the [open sheet readable](../docs/product.md#connectivity) during network loss. Distinguish pending, failed and confirmed changes. Verify safe retries and explicit conflict resolution on two devices (AC-003). Check sign-in expiry, account changes and loss of access with real inputs and pending operations as each becomes available. Preserve identity, unknowns and overrides when switching languages (AC-004).

**R5 · Supply the rules in use.** In parallel, identify the definitions and versions the character references. Check [source permissions and provenance](../docs/operations.md#rules-and-sources), supported calculations, citations, visible gaps and individual exceptions. Verify the selected package through build, import, resolution and the sheet. Use [manual entries for missing abilities and spells](../docs/features/a-character-management.md#first-release--getting-a-character-ready) where supported. Full editorial coverage and every search route can progress independently.

**R6 · Verify the same build.** Collect [delivery evidence](#delivery-evidence) for the combined journey. Before using real data, exercise the [operational backup and restore](../docs/operations.md#infrastructure). Record the qualifying evening without critical data loss or recourse to paper, then obtain [explicit maintainer acceptance](../docs/adr/0040-first-release.md). [Production approval and publication](../docs/development/releases.md#preparing-and-publishing-a-release) remain separate.

## Delivery evidence

**Local** Record revision, commands and results. Require a reproducible fresh start, isolated PostgreSQL, negative cases that fail on wrong data, matching Storybook and app states and the full read path. Before staging repeat the browser test against built frontend and BFF images in isolated Compose.

**CI** Record the run and revision separately, including migrations and package import on isolated PostgreSQL. Local checks do not establish CI success.

**Staging** Complete local acceptance first. Follow the [operating boundaries](../docs/operations.md). Record the target, revision, HTTPS result and rollback. Until authentication exists, restrict access and use synthetic data only. Keep missing external evidence open while continuing locally.

## Later priorities

The following order is provisional. See [product acceptance](../docs/product.md). Consider language and access control from the first module.

1. Accounts, sessions, allowlisting and ownership (AC-005).
2. Manual transfer, editing and inventory (AC-001).
3. Online session play with reliable saving, safe retries and protection against conflicting edits (AC-001 and AC-003).
4. More rule content, resource and spell consumption, rest and advancement (AC-006).
5. Background, notes, localization and sharing.

[Character export, validated import and demonstrated backup recovery](../docs/features/a-character-management.md#backup-and-recovery-after-100) follow 1.0.0 (MIR-26, file exchange in AC-004 and recovery in AC-007). Manual transfer and online saving stand on their own.

[Offline capabilities](../docs/epics.md#offline-use-after-100) are outside [1.0.0](../docs/development/releases.md#accepting-100). Expanding online actions does not depend on offline play or synchronization (AC-002).
