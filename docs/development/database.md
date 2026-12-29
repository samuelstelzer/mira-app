# Database and package operations

For the coordinated start use [local setup](start.md). The following individual commands also support isolated investigations. Run them from the repository root. Stop on failure.

## Roles and volumes

Use a dedicated PostgreSQL 17 instance and Linux Compose. Choose a fresh `COMPOSE_PROJECT_NAME` and free `MIRA_DB_PORT` for each independent setup. Keep both values stable. The manual default is `mira-app-local` with volume `mira-app-local_data` and loopback port 55432. Preserve unknown volumes. Older volumes can lack the importer or activate the owner automatically. Leave their data directories, bootstrap scripts and credentials intact. Use another project.

Set distinct local passwords per [.env.example](../../.env.example) in the Compose shell or supply a local ignored `.env` to Compose. Roles are initialized only on empty volumes. Changing environment values never updates existing passwords. Node commands use process variables, so use separate shells with the same port and only the relevant login.

| Role            | Variable                    | Responsibility                                                                          |
| --------------- | --------------------------- | --------------------------------------------------------------------------------------- |
| `postgres`      | `MIRA_DB_ADMIN_PASSWORD`    | Cluster initialization and administration                                               |
| `mira_owner`    | No login                    | Database and object ownership                                                           |
| `mira_migrator` | `MIRA_DB_MIGRATOR_PASSWORD` | Migration, seeds and operator commands with explicit `SET ROLE mira_owner`              |
| `mira_importer` | `MIRA_DB_IMPORTER_PASSWORD` | Package verification and [atomic installation](../adr/0017-installer.md)                |
| `mira_app`      | `MIRA_DB_PASSWORD`          | [Sign-in state](../adr/0041-sign-in.md) and [registration](../adr/0046-registration.md) |

Run `mise run db:up` and `mise run db:check` in the Compose shell. Verify database `mira`, migrator session and active owner. Local container initialization and health checks need the credentials. Each client receives only its own password. Infrastructure provisions operational logins, while Mira migrations grant object privileges. Use `mise run db:down` for the manual project to keep data.

## Migrations

Run `mise run db:migrate` with the migrator. The first run requires an empty target, including no unexpected functions or types in `public`. On repeat, [target validation](../../backend/infrastructure/database/migrate.ts) checks schemas, five base tables including the journal, the installation function from `0001`, three context tables from `0002`, two Homebrew tables from `0003`, characters and items from `0004`, the three sign-in tables from `0005`, three registration tables from `0006`, the consumption column from `0007`, ownership from `0008`, account profiles from `0009`, the [return reference and suspension trigger](../adr/0047-session-return.md) from `0010` and the suspension version from `0011`. Check owner, security-definer privileges, ordered journal timestamps and SQL hashes. Investigate empty or inconsistent journals and interrupted runs before retrying. Never reset a database to resolve a mismatch.

Migration `0008` requires an explicit [owner](../adr/0045-ownership.md) for each existing character. A fresh database needs no preparation. For an older database, first verify a backup and the existing accounts. As `mira_owner` prepare `app.character_owner_mapping(character_id uuid PRIMARY KEY, account_id uuid NOT NULL)` with verified pairs. Never infer ownership from row order, a name or the sample ID. Without a complete mapping to existing accounts the migration rolls back. Verify the result before removing the mapping. If accounts are missing, preserve the original database and prepare a separate fresh project for local checks.

Edit the [Drizzle schema](../../backend/infrastructure/database/schema.ts), then run `mise run db:generate`. Inspect SQL, add explicit column grants, update target checks and [isolated rollback](../../backend/infrastructure/database/__tests__/rollback.sql). Version SQL and metadata together. Keep applied migrations unchanged.

## Account access

Only the operator uses the [account access command](../../backend/app/account-access.ts). In a private migrator shell verify the intended database and port, including migration `0011`. Set `MIRA_DB_PORT`, `MIRA_DB_MIGRATOR_PASSWORD` and `MIRA_ACCOUNT_EMAIL`. Use the exact sign-in address. Surrounding whitespace and domain case are ignored. Local case, dots and plus tags matter. Keep output private and clear the address variable afterwards.

Run `mise run db:account-access inspect`. Check the returned address, account UUID, suspension version and state (`aktiv` or `gesperrt`). A shared display name cannot identify the account. Substitute the verified UUID and version in **one** command for the desired state.

| Action                       | Command                                               |
| ---------------------------- | ----------------------------------------------------- |
| Suspend and end all sessions | `mise run db:account-access suspend <uuid> <version>` |
| Permit fresh sign-in         | `mise run db:account-access restore <uuid> <version>` |

Exit zero confirms the observed state. Repeating an already satisfied command preserves the version and sessions. An unknown target, mismatched UUID or stale version cannot change access. A failed transition rolls back as a unit. The command checks again on a new connection after a write error. On a nonzero exit, missing reply or `ungewiss`, stop and run `inspect` once connectivity returns. Verify the current state and make a fresh decision before any further change. Never automate a retry or reversal.

Both operations preserve credentials, ownership and [registration approval](start.md#registration-test-mail). Restoration leaves old sessions invalid and attempt limits in force. See [operator decisions](../adr/0051-suspension.md).

## Packages and seeds

Build one synthetic package per command. Outputs are `compendium/dist/core-<version>.json` and the corresponding `.sha256`. Keep the [fixed example](../../compendium/fixtures/core-a.json) and [independent checksum](../../compendium/fixtures/core-a.sha256) unchanged.

| Command                    | Source and expectation                                                                                                                                                     |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `mise run builder:build A` | [Base](../../compendium/sources/core/) with Silberlicht and the ability maximum rule                                                                                       |
| `mise run builder:build B` | [Alternative](../../compendium/fixtures/b/sources/core/) with Mondschein and Glimmer, the latter exclusive to B                                                            |
| `mise run builder:build C` | [Overview](../../compendium/fixtures/c/sources/core/) with species, background, class, feat, armor, equipment effects and rules for ability maximum, HP, AC and initiative |

For the sheet use a fresh migrated project. Import with `mise run import-compendium compendium/dist/core-C.json` as importer. Prepare [synthetic sign-in](start.md#synthetic-sign-in) and run `mise run db:seed-character T02` as migrator. Use separate test projects for variants. The command reads exactly one artifact without a source tree or checksum file. Identical bytes are a no-op. Different bytes under the same version conflict. Build a new version. Import never migrates or activates a package.

For context tests use a different project. Import `compendium/dist/core-A.json` and run `mise run db:seed` as migrator. This selects A and Standard 2024 and creates a shield referencing Moonbeam. Repeat without changing revisions. Install B separately. Now `mise run db:seed B` must fail on the existing selection. Missing required targets abort the transaction. Never combine this seed with the sheet setup.

Use `@mira/compendium-schema` through its public exports. Check `isCollectionManifest`, `isEntry` and `extractReferences` as described in the [package contract](../../specs/domains/compendium.md#package-contract). For standalone data use `Value.Check(ItemDataSchema, data)` from `typebox/value`. Keep importer validation of bytes, schema, hashes and references separate from SQL authorization.

## Separate servers

After migration start `mise run backend:dev` in the runtime shell. Use [synthetic sign-in](start.md#synthetic-sign-in) for local accounts. The default `MIRA_ORIGIN` is `http://127.0.0.1:5173`. Configure the exact HTTPS origin without a trailing slash outside loopback. Startup never migrates, imports or seeds. Run `mise run frontend:dev` in a separate shell without credentials for [Vue with hot reload](http://127.0.0.1:5173). For another API port match backend `PORT` with frontend `MIRA_API_PORT`. Stop each with Ctrl+C. See the [session contract](../../specs/features/personal-access.md#implemented-session-api).
