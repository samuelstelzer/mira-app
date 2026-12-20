# ADR 0009 · Mira product versioning

**Accepted on 2026-12-20 · Target policy.** This decision defines the release process. Implementation and rollout are separate work. The `VER-` prefix distinguishes the original discussion IDs from other Mira references.

## Context

**VER-V1** Players need to know what changed. The maintainer needs to identify the exact build involved in a report, track product progress and practise a repeatable release process during early development. A Git revision identifies source code but says little about the impact of a change.

Frontend and BFF ship together under [Q132, W05 and INF4](../../ROADMAP.md). The infrastructure repository's ADR 0003 (IF1, R1, R3a, R5a–R5b and R6b) governs deployment. Both images carry the lookup tag `sha-<short-revision>`. The app revision, Compose revision and both image digests identify the release. Production uses the exact images tested on staging. Rollback compatibility requires evidence for the actual transition.

## Decision

### Product versions

**VER-V2** Give Mira one `MAJOR.MINOR.PATCH` version. We borrow the numbering convention from SemVer to describe the impact on players. A major version marks a product generation. It makes no compatibility promise for APIs, database schemas, character exports or rule packages. Each data format owns its compatibility policy. [CP14](../../specs/compendium/README.md) governs compendium packages independently.

| ID | Change | Version rule |
|---|---|---|
| VER-V2a.2 | A new product generation fundamentally changes how players use Mira | Increment major from 1.0.0 onward |
| VER-V2b | A new capability or substantial extension of an existing one | Increment minor |
| VER-V2c | A bug fix, security correction, performance improvement or small usability improvement | Increment patch |
| VER-V2d.2 | Internal work with no product impact, such as a refactoring or CI change | Keep the current version |

Apply the highest applicable increment once per planned product release. Reset lower components to zero. A coordinated internal API change or a migration that limits rollback does not by itself trigger a major increment.

**VER-V6d** A substantial addition of playable content, such as a large new spell collection, can justify a minor increment even if the application code is unchanged. Routine corrections or isolated additions to a package need no app version change. The package still follows its own publication rules.

**VER-V5d, VER-V6b, VER-V6c** Start at `0.1.0` before the first staging deployment. Use the release process from the start. Feature milestones can advance the version to `0.2.0` and beyond before the first production deployment. During 0.x, use a minor increment for a change that would otherwise start a new generation. Reserve `1.0.0` for the acceptance decision below.

### Preparing and publishing a release

**VER-V3d** During feature development, Codex maintains the English root `CHANGELOG.md` under `Unreleased`. Describe the effect on users. Group entries under New, Improved, Fixed, Removed, Security and Important notes as applicable. Keep purely internal details in Git and deployment records.

**VER-V3a.4** Automatically propose the increment and release notes from the pending changes. The maintainer reviews both and confirms the version. Include changes from any milestones that have yet to reach production when preparing the first player-facing announcement.

**VER-V3b, VER-V3c.1** Record the approved version in the root `VERSION` file and group the corresponding changelog entries under that version before building. Both images use that single value. Distinguish candidate builds by revision without an `-rc` suffix. A failed staging check can be corrected under the same unpublished version. A deliberate new feature milestone may advance it.

**VER-V6e** Check release intent during manual production approval in addition to the infrastructure checks. The version string alone cannot establish eligibility.

| ID | Current staging build | Eligible for production |
|---|---|---|
| VER-RS1 | Development build with product changes outside an approved release | No |
| VER-RS2 | Prepared product release covering all included product changes | Yes, after successful staging checks |
| VER-RS3 | Verified technical follow-up to a published version with no pending product changes included | Yes, after successful staging checks |

**VER-V3e** After the first successful production deployment of a product version, automatically tag the deployed app revision with `v<version>` and create the GitHub Release `Mira <version>`. Staging-only milestones receive neither. Technical follow-ups retain the version and leave the tag and release in place.

**VER-V6f** A rollback restores the previous build and its displayed version. Preserve published tags and mark a withdrawn product release as withdrawn on GitHub. Never reassign a published version to a replacement product release. For example, after withdrawing `0.4.0` and restoring `0.3.2`, publish the correction to `0.4.0` as `0.4.1`. The infrastructure release history remains authoritative for individual deployments.

### Visibility in Mira

**VER-V4a.4, VER-V4b** Show the product version in navigation and in About Mira, accessible from settings. Expandable diagnostics let players copy the product version, frontend revision, BFF revision and environment. Reporting both revisions helps identify an old browser tab after a deployment. Exclude character data and internal infrastructure details.

**VER-V4c** Show `DEV` and `STA` persistently in development and staging. Show `PRD` only in production diagnostics. Obtain the environment at runtime so promotion preserves both image digests.

**VER-V4d.3, VER-V4e.2** Treat localized German and English release notes and the discreet “New” indicator as a separate feature. Clear the indicator when the player reads the notes. Technical deployments do not trigger it.

### Accepting 1.0.0

**VER-V5a.3, VER-V5b, VER-V5e** The maintainer explicitly approves 1.0.0 once a player in the first group can reliably replace their paper sheet with Mira. Require at least one complete regular game session using Mira as the primary sheet without critical data loss or needing the paper sheet. This practical check complements the [product acceptance scenarios](../product.md).

| ID | Required capabilities |
|---|---|
| VER-GA1–GA3 | Protected personal access, manual entry and editing of an existing character, and a calculated sheet supporting house rules |
| VER-GA4–GA6 | In-session tracking of hit points, resources, spell slots and inventory, short and long rests, and reliable saving on mobile |
| VER-GA7–GA8 | Protection against silent loss of concurrent edits, export, validated import and demonstrated recovery from backup |

**VER-GA9, VER-V6a, VER-V5c.3** The qualifying session may require connectivity. Offline play is optional for 1.0.0. The separate P15 and AT2 goal covers offline edits and later synchronization.

**VER-GA10–GA14** Guided character creation, guided level advancement, a complete compendium, campaign and game master tools, and in-app release notes are outside the 1.0.0 acceptance criteria.

## Consequences

Product versions may skip numbers in production. Several deployments may also share one product version. Diagnosis therefore needs revisions, and operations still need the complete release identity. The maintainer can practise release preparation before production without presenting a staging milestone as a published release.
