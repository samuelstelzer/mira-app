# Repository responsibilities

## Infrastructure

Mira integration with the existing infrastructure repository is pending. Leave the existing website and Webhosting S untouched. Choose a separate Hetzner Cloud server, budget and DNS zone before ordering. Obtain approval for each paid order and each push.

The infrastructure repository owns the host, routing, environment values, rollout and backups. Review the OpenTofu plan before applying it. Protect state, credentials and keys outside Git. Ansible provisions Linux and Docker from WSL or Linux CI. Caddy terminates HTTPS and routes `/api` to the BFF and other paths to Vue. Separate domains, databases, credentials, networks and volumes for staging and production. Both share the host failure risk.

Mira owns tests, Dockerfiles, application Compose, migrations and image builds. Release immutable frontend and backend images together. GHCR remains a proposal. Include migrations, importer and package in the backend image. Infrastructure invokes migration and import separately with their respective roles before starting the new version. Stop deployment on import failure. Promote the exact images verified on staging. Rollback leaves package selections intact. Coordinate with the infrastructure repository's migration and import procedures.

Follow infrastructure ADR 0003 for deployment. Tag both images with `sha-<short-revision>` for lookup. Record the app revision, Compose revision and both image digests together. A [product version](development/releases.md) alone cannot identify a deployment. Check rollback compatibility for each actual transition.

Before real data, exercise encrypted off-site backup and restore to a separate database. Document retention, failure notifications and updates. Keep secrets out of logs and instructions. See [delivery evidence](../planning/Roadmap.md#delivery-evidence).

## Rules and sources

For a reproducible [source assessment](../editorial/README.md), run `mise run editorial:check`. The report traces the evidence and gives a separate decision for each use. Run `mise run editorial:check inventory <scope-id>` to check the permitted facts and obligations for one scope. Unassessed uses remain open.

Run `mise run editorial:check parts <scope-id>` to retrieve [inventoried parts](../editorial/README.md#locate-inventoried-parts) and open gaps under the matching inventory decision. After [comparison with the original](../editorial/README.md#compare-a-range-with-the-original), use `mise run editorial:check range <scope-id> <item-id>` to select a complete range. This leaves the rest of the publication open.

To [extend an inventory to its chapter](../editorial/README.md#extend-a-spell-inventory-to-its-chapter), assess the chapter separately and link the checked item scopes. Run `mise run editorial:check parts guide-v1-en-chapter-two` to inspect retained checks, unexamined positions and conflicts. Compare disputed positions with the original before selecting the affected range again.

Use the [source assessment and excerpt approval rules](../specs/features/source-assessment.md#decide-each-use-separately) before recording source material. Run `mise run editorial:check excerpt <scope-id> <part-id> ...` to [check every requested part](../editorial/README.md#check-excerpt-approval) against the current storage decision and one explicit approval for the bounded range. Keep [editorial records](../specs/features/source-assessment.md#shared-editorial-checks) under version control in Mira and separate from the package inputs.

Run `mise run editorial:check draft <scope-id> <item-id>` to [inspect an independent paragraph](../editorial/README.md#capture-an-independent-paragraph) and its restrictions. For synthetic exercises, `mise run editorial:capture <scope-id> <item-id> <part-id>` accepts wording and a change notice on standard input. The general editorial check validates saved drafts without printing their wording.

For a [complete synthetic spell](../editorial/README.md#compare-a-complete-spell), use `--in-range` on capture for dependent parts. Supply independent source observations to `mise run editorial:compare <scope-id> <item-id>`. Reopen with the draft command to check the comparison against the current wording and evidence.

For [an original spell](../editorial/README.md#identify-an-original-spell), check the separate identity permission with `mise run editorial:check identity <scope-id> <item-id>`. Reopen the assignment with `mise run editorial:check assignment <scope-id> <item-id>` or `mise run editorial:check variant <variant-id>`.

Keep compendium JSON, optional localized Markdown, schema, builder and Mechanics inside Mira. The backend resolves installed definitions through a port. Mechanics evaluates their parameters. Installation and activation are separate. Existing characters retain their selections. Decide retention for referenced versions before production.

After synthetic fixtures, admit approved excerpts only. Aim for both [SRDs 5.1 and 5.2.1](https://www.dndbeyond.com/srd). Compare editions using Bless / Segnen. Separate stable identities, variants and translations. Record source, version, location, license, attribution and changes. AI-assisted editorial structuring may precede human review. Keep runtime independent of AI. Check references, duplicates, translations, values and reproducible output. Support private additions and links for gaps. Exclude wholesale wiki copies and materials with unclear rights.
