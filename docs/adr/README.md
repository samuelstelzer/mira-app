# Architecture decisions

Use [the template](template.md) for one independently changeable decision. Choose the next unused number. Keep accepted records stable. Record substantive changes in a new decision. Set the old status to superseded, add `superseded-by` with the successor ID and cite the old ID in the successor. Other statuses are proposed, accepted, rejected and deprecated. Record the original decision date. Numbers below ten are retired.

| ID                                        | Title                                  | Status     | Date       |
| ----------------------------------------- | -------------------------------------- | ---------- | ---------- |
| [ADR-0010](0010-frontend.md)              | Vue for the player interface           | accepted   | 2026-12-14 |
| [ADR-0011](0011-theme.md)                 | Shared Mondwacht theme                 | accepted   | 2026-12-15 |
| [ADR-0012](0012-fetch.md)                 | Handwritten Fetch client               | accepted   | 2026-12-14 |
| [ADR-0013](0013-offline.md)               | Installable offline client             | accepted   | 2026-12-14 |
| [ADR-0014](0014-sessions.md)              | Same-origin sessions                   | accepted   | 2026-12-14 |
| [ADR-0015](0015-hosting.md)               | Shared host with isolated environments | accepted   | 2026-12-14 |
| [ADR-0016](0016-roles.md)                 | Separate database identities           | superseded | 2026-12-15 |
| [ADR-0017](0017-installer.md)             | Append-only package installation       | accepted   | 2026-12-19 |
| [ADR-0018](0018-workspace.md)             | One application monorepo               | accepted   | 2026-12-19 |
| [ADR-0019](0019-monolith.md)              | Modular backend monolith               | accepted   | 2026-12-19 |
| [ADR-0020](0020-fastify.md)               | Fastify on Node.js                     | accepted   | 2026-12-19 |
| [ADR-0021](0021-wiring.md)                | Explicit port wiring                   | accepted   | 2026-12-19 |
| [ADR-0022](0022-drizzle.md)               | Drizzle persistence adapters           | accepted   | 2026-12-19 |
| [ADR-0023](0023-connections.md)           | PostgreSQL connection lifetime         | accepted   | 2026-12-19 |
| [ADR-0024](0024-migrations.md)            | Reviewed SQL migrations                | accepted   | 2026-12-19 |
| [ADR-0025](0025-validation.md)            | Authoritative server validation        | accepted   | 2026-12-19 |
| [ADR-0026](0026-compendium.md)            | Independent declarative compendium     | accepted   | 2026-12-19 |
| [ADR-0027](0027-packages.md)              | Reproducible rule artifacts            | accepted   | 2026-12-19 |
| [ADR-0028](0028-storage.md)               | Separate schemas in one database       | accepted   | 2026-12-19 |
| [ADR-0029](0029-context.md)               | Pinned rule contexts                   | accepted   | 2026-12-19 |
| [ADR-0030](0030-documents.md)             | Character revision boundary            | accepted   | 2026-12-19 |
| [ADR-0031](0031-purity.md)                | Pure shared Mechanics                  | accepted   | 2026-12-19 |
| [ADR-0032](0032-calculation.md)           | One explainable calculation            | accepted   | 2026-12-19 |
| [ADR-0033](0033-snapshot.md)              | One character snapshot                 | accepted   | 2026-12-19 |
| [ADR-0034](0034-presentation.md)          | Isolated presentation contracts        | accepted   | 2026-12-19 |
| [ADR-0035](0035-exports.md)               | Feature entry points by role           | accepted   | 2026-12-19 |
| [ADR-0036](0036-references.md)            | Stable content references              | accepted   | 2026-12-19 |
| [ADR-0037](0037-versioning.md)            | Product versioning                     | accepted   | 2026-12-20 |
| [ADR-0038](0038-publication.md)           | Production publication                 | accepted   | 2026-12-20 |
| [ADR-0039](0039-diagnostics.md)           | Player-visible build identity          | accepted   | 2026-12-20 |
| [ADR-0040](0040-first-release.md)         | First stable release                   | accepted   | 2026-12-20 |
| [ADR-0041](0041-sign-in.md)               | Narrow runtime writes for sign-in      | accepted   | 2026-12-28 |
| [ADR-0042](0042-registration.md)          | Confidential registration requests     | accepted   | 2026-12-28 |
| [ADR-0043](0043-sign-out.md)              | Browser sign-out across restarts       | accepted   | 2026-12-28 |
| [ADR-0044](0044-preview.md)               | Read-only registration preview         | accepted   | 2026-12-28 |
| [ADR-0045](0045-ownership.md)             | Owner-bound character snapshots        | accepted   | 2026-12-29 |
| [ADR-0046](0046-registration.md)          | Account creation before session start  | accepted   | 2026-12-29 |
| [ADR-0047](0047-session-return.md)        | Returning to a protected sheet         | accepted   | 2026-12-29 |
| [ADR-0048](0048-first-character.md)       | Atomic first character creation        | accepted   | 2026-12-29 |
| [ADR-0052](0052-counts.md)                | Confirmed stack corrections            | accepted   | 2026-12-29 |
| [ADR-0054](0054-damage-draft.md)          | Protecting unsent damage               | accepted   | 2026-12-30 |
| [ADR-0055](0055-creation-recovery.md)     | Recovering a submitted first save      | accepted   | 2027-01-01 |
| [ADR-0056](0056-character-corrections.md) | Correcting a saved character           | accepted   | 2027-01-01 |
