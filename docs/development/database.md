# Database and package operations

For the coordinated start use [local setup](start.md). The following individual commands also support isolated investigations. Run them from the repository root. Stop on failure.

## Roles and volumes

Use a dedicated PostgreSQL 17 instance and Linux Compose. Choose a fresh `COMPOSE_PROJECT_NAME` and free `MIRA_DB_PORT` for each independent setup. Keep both values stable. The manual default is `mira-app-local` with volume `mira-app-local_data` and loopback port 55432. Preserve unknown volumes. Older volumes can lack the importer or activate the owner automatically. Leave their data directories, bootstrap scripts and credentials intact. Use another project.

Set distinct local passwords per [.env.example](../../.env.example) in the Compose shell or supply a local ignored `.env` to Compose. Roles are initialized only on empty volumes. Changing environment values never updates existing passwords. Node commands use process variables, so use separate shells with the same port and only the relevant login.

| Role            | Variable                    | Responsibility                                                                          |
| --------------- | --------------------------- | --------------------------------------------------------------------------------------- |
| `postgres`      | `MIRA_DB_ADMIN_PASSWORD`    | Cluster initialization and administration                                               |
| `mira_owner`    | No login                    | Database and object ownership                                                           |
| `mira_migrator` | `MIRA_DB_MIGRATOR_PASSWORD` | Migration and synthetic preparation with explicit `SET ROLE mira_owner`                 |
| `mira_importer` | `MIRA_DB_IMPORTER_PASSWORD` | Package verification and [atomic installation](../adr/0017-installer.md)                |
| `mira_app`      | `MIRA_DB_PASSWORD`          | [Sign-in state](../adr/0041-sign-in.md) and [registration](../adr/0046-registration.md) |

Run `mise run db:up` and `mise run db:check` in the Compose shell. Verify database `mira`, migrator session and active owner. Local container initialization and health checks need the credentials. Each client receives only its own password. Infrastructure provisions operational logins, while Mira migrations grant object privileges. Use `mise run db:down` for the manual project to keep data.

## Migrations

Run `mise run db:migrate` with the migrator. The first run requires an empty target, including no unexpected functions or types in `public`. On repeat, [target validation](../../backend/infrastructure/database/migrate.ts) checks schemas, five base tables including the journal, the installation function from `0001`, three context tables from `0002`, two Homebrew tables from `0003`, characters and items from `0004`, the three sign-in tables from `0005`, three registration tables from `0006`, the consumption column from `0007`, ownership from `0008`, account profiles from `0009` and the [return reference and suspension trigger](../adr/0047-session-return.md) from `0010`, both [creation columns](../adr/0048-first-character.md) from `0011` and the [creation receipts](../adr/0055-creation-recovery.md) from `0012` and [correction receipts](../adr/0056-character-corrections.md) with a revision trigger from `0013`. The isolated play branch adds sessions and transitions (0025–0027), expenditure (0028–0030) and the [character write guard](../adr/0056-character-corrections.md) (0032) and the [time of the recorded end state](../adr/0050-play.md#finishing-an-empty-evening) (0033). The reserved file numbers are separate from contiguous journal indices. Preserve the applied prefix. Never apply this combination to a database with an alternate journal. The runtime can read character revisions and correction receipts. The correction function owns changes to the document and its receipt. Check owner, security-definer privileges, ordered journal timestamps and SQL hashes. Investigate empty or inconsistent journals and interrupted runs before retrying. Never reset a database to resolve a mismatch.

Migration `0033` checks open evenings before installing the history. The last transition and latest applied spend set the earliest legal end. Preserve the last recorded inputs, or the start when earlier transitions have no checkpoint. Replay only verifiable balance reductions after that checkpoint for comparison. Require the exact character, inventory and revisions. Closed evenings stay untouched. An unprovable history stops the transaction with `Offener Spielabend ohne belegbare Historie`. Verify that the journal and data are unchanged. Keep the prior software and data intact, preserve the records and resolve the missing evidence with the owner before retrying the same migration. Never invent a checkpoint, end an evening automatically or change a journal to pass the check.

Migration `0008` requires an explicit [owner](../adr/0045-ownership.md) for each existing character. A fresh database needs no preparation. For an older database, first verify a backup and the existing accounts. As `mira_owner` prepare `app.character_owner_mapping(character_id uuid PRIMARY KEY, account_id uuid NOT NULL)` with verified pairs. Never infer ownership from row order, a name or the sample ID. Without a complete mapping to existing accounts the migration rolls back. Verify the result before removing the mapping. If accounts are missing, preserve the original database and prepare a separate fresh project for local checks.

Edit the [Drizzle schema](../../backend/infrastructure/database/schema.ts), then run `mise run db:generate`. Inspect SQL, add explicit column grants, update target checks and [isolated rollback](../../backend/infrastructure/database/__tests__/rollback.sql). Version SQL and metadata together. Keep applied migrations unchanged.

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

### Independent catalogue

Build the [synthetic sample](../../compendium/fixtures/lantern/sources/lantern/) with `mise run builder:build lantern`. Import `compendium/dist/lantern-J.json` with `mise run import-compendium compendium/dist/lantern-J.json` as importer. The [reading grants](../../backend/application/catalogue.ts) select 21 spell variants in 19 groups across two publications by namespace, version, kind and exact ID. They exclude the sealed entry and all of Lantern A (`mise run builder:build lantern-old`). With Trail A installed, only its class joins the catalogue. This fixed sample has no account-specific grants.

Open `/#/catalogue` without a character seed. The [HTTP contract](../../specs/openapi.json) exposes category counts at `GET /api/catalogue` and names at `GET /api/catalogue/spell` and `GET /api/catalogue/class`. Each request reads the current selection in one query. No parameters select a revision or a private context. A successful empty result is an empty array. A failed read returns 503. Each choice has an opaque ID, both language fields (null for a missing name), category, edition, nullable concept ID and nullable English source title. Group only by explicit concept within a category. Each permitted variant counts once, regardless of citations.

Open `/#/catalogue/rule/lantern:spell:bless:2014` or choose a variant in Spells. The same published reader uses `GET /api/rules/{id}?from=catalogue` for catalogue grants, including related variants. Omitting `from` retains search grants. Unknown or repeated values return 404. The client keeps the two reading purposes separate in direct links and query keys. Returning reloads the category and restores the chosen ID, focus and position. A missing choice focuses the list with a notice. A fresh catalogue link returns to the category overview. From a list, each successful variant switch keeps that list as its direct return destination. Browser Back steps through the previous details with the chosen reading language and saved positions. Browser Forward can revisit them even after a direct return. A failed switch leaves the current URL and detail intact.

In the detail, switch reading language without changing the route, list language or chosen edition. A new list selection starts in the interface language. Moon Ward 2014 has both an official German text and a reviewed alternative. Only the official text appears. The unrelated Bless from Hill Almanac shows the reviewed translation credited to Mira alongside its English citation. Switch to English to read the original. Dawn keeps its German name and rank when the description and page are available only in English. Its verbal requirement is disputed, its gestures are restricted and it needs no material. Bless 2024 from Salt Atlas requires sea salt despite the unknown minimum value.

The 2014 spell requires a reusable seashell. Its two citations include Salt Atlas (2024), revision 2, page 12 in German and 14 in English. A publication's optional `revision` is independent of the rules edition and package version. Granted wording can include citation-specific `notes` with a kind (`clarification`, `summary` or `conclusion`), credit and German and English text. Hill Almanac also has an unrelated 2024 spell with that name.

### Name search

Open `/#/search` without a character seed or a catalogue request. The catalogue reader supplies `GET /api/name-search?q=Bless` across categories. Both lists use Lantern J. Only search includes Moon Ward 2024 and the coastal Echo. Only browsing includes Bless 2014 and the unrelated Bless from Hill Almanac. Pass one nonblank `q` value. Missing, repeated or blank input returns 400. A failed read returns 503. Each result includes the catalogue names, ID, category, whether the match is exact and one strongest match. For current names, `matched` is `de`, `en` or `both`. A recorded match returns only `{name, language, kind}` in `matched`, even when the current name uses the same language. Exact names beat substrings. Ties favor current names and then the first recorded match in citation order. Each result also includes the rules `edition`, a nullable `conceptId` and a nullable `source`. The source is the English title of the first cited publication when its title is permitted in the same package revision. Neither the title nor a concept ID is searchable.

The client sorts matches by exactness, displayed name and stable ID. It groups only returned matches of the same kind with the same explicit concept ID. The first choice determines group order. The count refers to selectable variants. Try `Moon Ward` for both editions, `Echo` for unrelated 2024 spells from Salt Atlas and Hill Almanac, and `Mist` for a whole name grouped with a differently named partial match before an unrelated partial match.

Repeat setup to install Lantern J alongside earlier packages. Search for `Lunar Guard` or `Silver Shelter` to select the same [2014 spell](../../compendium/fixtures/lantern/sources/lantern/spell/moon-ward/2014.json) once across two publications. `Bless` matches both the current name and an alternative for `Zephyr` before the partial match `A Blessing`. A restricted former name on that partial match and a mention in the description of `Dawn` have no effect. Install Trail A to also find the class `Pathfinder`. The selection excludes its spells.

### Published search results

Open `/#/rule/lantern:spell:bless:2024` or select Segnen from search. The client encodes the opaque variant ID as one path segment for `GET /api/rules/{id}`. The [reader](../../backend/infrastructure/database/catalogue.ts) resolves that ID, its citation edges and publications in one statement. Search grants allow names, rank or hit die and permitted citations. Bless, Dawn and both Moon Ward editions also allow synthetic components and wording. For related choices the reader restricts the same statement to the requested identity and its explicit concept within the granted namespace, version and category. The optional `related` list contains other permitted IDs, localized names, edition and an allowed source title. Selecting a variant requests its own detail. Missing or inaccessible variants return 404, inconsistent references return 500 and read failures return 503. All responses disable storage.

Official German wording takes precedence over a reviewed German translation (`reviewedTranslation` with `text` and `credit` in the spell package). The response includes `editorialCredit` only when that translation supplies `description.de`. Moon Ward shows the official text in 2014 and the credited translation in 2024. The English original remains available in each edition. The language switch stays local to the detail. A successful variant request adds a history entry. Failed requests leave the current detail and URL in place for retry.

During history navigation, a network failure can show a previously read variant from the same open detail with a retry. The in-memory copy expires on leaving the detail. A denied, invalid or mismatched response discards that variant.

Bless cites different pages in German and English. Dawn retains its German name with an English passage and citation. Beacon has only a name and a citation. The search history entry holds the original input, selected ID and position. Returning reloads the matches and restores focus only if the choice remains available. A fresh detail link returns to an empty search.

### Spell slot fixture

In a fresh isolated database with the synthetic owner and C installed, run `mise run builder:build arcana`, `mise run import-compendium compendium/dist/arcana-A.json` and `mise run db:seed-character slots`. Use the same roles as for [Nera](#neras-spell-list). The [synthetic supplement](../../compendium/fixtures/arcana/sources/arcana/) owns its rule set, casting features, example classes and one subclass. Its short tables illustrate test cases only. The seed derives full initial balances before commit. Repeating the seed verifies the stored character without replenishing slots.

### Hit dice fixture

Use the [same packages](#spell-slot-fixture) and a fresh isolated database. Choose `mise run db:seed-character dice` for three ranger levels and two warlock levels. The synthetic fixture starts with three d10 and two d8 and specifies long rest recovery. Repeating the seed verifies the original state without refilling dice.

### Counter fixture

Use the [hit dice setup](#hit-dice-fixture) in a fresh project with `mise run db:seed-character counter` instead. The synthetic ranger has five points with a minimum of one and three links costing one, one and two. Two independent counters named Echo start at three and four uses out of four. One links to an ability and the other to an owned pair of boots. A fourth pool has no recorded balance. Repeating the seed checks the original state.

### Feat payment fixture

Use the [slot setup](#spell-slot-fixture) with a fresh project and `mise run db:seed-character choice`. The synthetic Star Step feat has one free use per long rest and one shared rank 1 slot left. The rank 2 slots and pact magic remain separate. Use `mise run test:e2e choice` for the [payment and recovery cases](../../frontend/e2e/choice.spec.ts).

### Nera's spell list

Use a separate fresh migrated project for Nera. Keep the default local volume intact. Prepare the [synthetic owner](start.md#synthetic-sign-in), build and import C as above, then build the [Trail supplement](../../compendium/fixtures/trail/sources/trail/) with `mise run builder:build trail`. Import `compendium/dist/trail-A.json` with `mise run import-compendium compendium/dist/trail-A.json`. Run `mise run db:seed-character Nera` as migrator in place of the default sheet seed. The two selected packages supply Standard 2024, the class and two spell variants.

For an isolated browser run use `mise run test:e2e Nera`. The separate `mise run test:e2e invalidSpell` case changes a valid selection after seeding. The reader must return HTTP 500 with `character_invalid`. The import suite independently rejects the same missing 2014 target during the `invalidSpell` seed and checks rollback.

## Separate servers

After migration start `mise run backend:dev` in the runtime shell. Use [synthetic sign-in](start.md#synthetic-sign-in) for local accounts. The default `MIRA_ORIGIN` is `http://127.0.0.1:5173`. Configure the exact HTTPS origin without a trailing slash outside loopback. Startup never migrates, imports or seeds. Run `mise run frontend:dev` in a separate shell without credentials for [Vue with hot reload](http://127.0.0.1:5173). For another API port match backend `PORT` with frontend `MIRA_API_PORT`. Stop each with Ctrl+C. See the [session contract](../../specs/features/personal-access.md#implemented-session-api).
