# Mira roadmap

The [product vision](../docs/vision.md) describes how play, preparation and shared history could fit together. The [product index](../docs/epics.md) groups features by player outcome. This roadmap tracks delivery.

## Available locally

The [sign-in page](../specs/features/personal-access.md#implemented-session-api) confirms existing synthetic accounts and signs out the current browser. Pending sign-out blocks sign-in and registration across tabs and restarts. The [registration request](../docs/development/start.md#registration-test-mail) delivers local test mail. The [registration preview](../specs/features/email-registration.md#implemented-preview-api) checks the link and proposed inputs without consuming it. [Account creation](../specs/features/email-registration.md#implemented-completion-api) consumes all links for the address and starts a fresh session in the completing browser. The [read-only sheet](../specs/features/read.md) resolves the current owner, checks direct links and hides personal data on revocation and expiry. Returning or reconnecting immediately refreshes the authorised snapshot. Temporary outages trigger retries while the open sheet remains protected by the sign-in deadline. Deliberate sheet navigation updates the session across tabs. After expiry the same account can reopen its previous sheet after a fresh check and read. The [damage preview](../docs/adr/0054-damage-draft.md) protects unsent input and compares refreshed balances. Applying damage, general input recovery, action reconciliation and character selection remain open. A reproducible compendium build, migration, transactional import, seed and resolution through the backend port precede the browser path. Test each real module boundary as it appears. Vue calculates the overview from inputs returned by Fastify and PostgreSQL. Independent seeds vary equipment, health and Dexterity. Storybook covers isolated states.

[Manual entry](../specs/features/character-editing.md) lets players enter a name and base scores from an empty account and discard the draft. After expiry the same account can recover the draft in the same tab after a fresh account check. The [first save](../docs/adr/0048-first-character.md) accepts an explicit synthetic rule selection and opens a partial sheet on the owner's devices. After a lost response, [recovery](../docs/adr/0055-creation-recovery.md) checks the original operation before retrying. [Corrections](../docs/adr/0056-character-corrections.md) preview and save base scores, [origin choices](../specs/domains/characters.md#identity-and-origin) and [training and languages](../specs/features/actions.md#training) against a verified sheet. Other edits and character selection remain open.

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

## Delivery evidence

**Local** Record revision, commands and results. Require a reproducible fresh start, isolated PostgreSQL, negative cases that fail on wrong data, matching Storybook and app states and the full read path. Before staging repeat the browser test against built frontend and BFF images in isolated Compose.

**CI** Record the [candidate and main push runs](../docs/development/quality.md#integration-gate) and their exact revision separately, including migrations, rollback and package import on isolated PostgreSQL. Local checks do not establish CI success.

**Staging** Complete local acceptance first. Follow the [operating boundaries](../docs/operations.md). Record the target, revision, HTTPS result and rollback. Until authentication exists, restrict access and use synthetic data only. Keep missing external evidence open while continuing locally.

## Later priorities

The following order is provisional. See [product acceptance](../docs/product.md). Consider language and access control from the first module.

1. [Accounts and access](../docs/features/k-accounts-and-access.md#first-release), including registration, sign-in sessions and ownership (AC-005).
2. Manual transfer, editing and inventory (AC-001).
3. Online session play with reliable saving, safe retries and protection against conflicting edits (AC-001 and AC-003).
4. More rule content, resource and spell consumption, rest and advancement (AC-006).
5. Background, notes, localization and sharing.

[Character export, validated import and demonstrated backup recovery](../docs/features/a-character-management.md#backup-and-recovery-after-100) follow 1.0.0 (MIR-26, file exchange in AC-004 and recovery in AC-007). Manual transfer and online saving stand on their own.

[Offline capabilities](../docs/epics.md#offline-use-after-100) are outside [1.0.0](../docs/development/releases.md#accepting-100). Expanding online actions does not depend on offline play or synchronization (AC-002).
