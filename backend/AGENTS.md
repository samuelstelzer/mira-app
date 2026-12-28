# TypeScript backend

Read the [repo rules](../AGENTS.md), [quality matrix](../docs/development/quality.md) and [backend wiring](../docs/adr/0021-wiring.md). Run `mise run backend:check` from the repository root.

## Dependencies

- **BE-1** Keep the backend independent of the frontend. Deny feature dependencies by default. Allow approved dependencies through public contracts only.
- **BE-2** Keep shared code independent of features. Wire adapters explicitly in `app/`. Features must never import the composition root.
- **BE-3** Keep domain logic and use cases independent of HTTP, storage and framework types. Isolate Fastify in startup and HTTP adapters. Keep database access inside infrastructure adapters.
- **BE-4** Extend [ESLint](eslint.config.mjs) and [architecture probes](check-imports.ts) with each new boundary. Check resolved imports including types, re-exports, cycles and paths via helpers. Reject unknown local targets. Record gaps separately from type checks.
- **BE-401** Use ESM imports with literal targets. Avoid custom loaders. Do not import or re-export `node:module` or `module`, or access `process.getBuiltinModule` through properties, destructuring, imports or re-exports. These can load dependencies outside the import checks.
- **BE-402** Only the [artifact adapter](infrastructure/compendium/artifact.ts) and [Homebrew adapter](infrastructure/compendium/homebrew.ts) may import `@mira/compendium-schema` by its public package name. Keep deep imports blocked. Consume JSON artifacts without importing builder code, including through helpers, types or re-exports. The ESLint alias in [the shared Node configuration](../eslint-node.mjs) only resolves the forbidden target.
- **BE-403** Keep local helpers in checked `.ts` files. Reject imports of unchecked formats such as `.mts` and `.mjs` at the first edge. The [unchecked helper](./__tests__/unchecked-helper.mts) is a resolver fixture for the negative probe only.
- **BE-404** Wire the [import command](app/import-compendium.ts) separately from migration and startup. Keep the installation decision and port in [application](application/install-package.ts). The [database adapter](infrastructure/database/package-store.ts) uses one importer client and transaction. Treat entry IDs as opaque.
- **BE-405** Wire the [seed](app/seed.ts) separately. Share the migrator [owner session](infrastructure/database/owner.ts) only between migration and seed. Use the [reader port](application/rule-context.ts) for required definitions. Resolve opaque IDs only against selected versions. Run the same resolution before committing the seed and in reader reads. Verify both via `mise run test:import`.
- **BE-406** Compose Homebrew metadata with public data schemas exactly once. Derive required links in the adapter. Keep template provenance in JSONB. Check each link against its definition and resolve targets via the [Homebrew port](application/homebrew.ts) in the same context and transaction. Do not infer origin from ID syntax.
- **BE-407** Wire the synthetic reader and HTTP adapter only in the isolated test entry `infrastructure/database/__tests__/serve-sheet.ts`. Keep the read operation in `application/character.ts` free of transport and storage types. Resolve the character, inventory and definitions in one read-only repeatable-read transaction. Reuse the read operation in the separate migrator character seed. Never migrate, import or seed at server startup.
- **BE-408** Keep the public response schemas in `infrastructure/character-contract.ts`. Check the published OpenAPI contract against the real HTTP handler and its consumers. Expose inputs and stable source references without character UUIDs, database metadata or computed statistics.
- **BE-5** Enforce account and object access on the server. Use transactions where needed. Never log passwords, cookies or private content.
- **BE-6** Name TypeScript modules for their operation, concept or adapter. Use English identifiers.
- **BE-7** Add layers and packages only with their first use. Allow local and external imports per backend role in [ESLint](eslint.config.mjs). Only [the migration command](app/migrate.ts) may call [the migration adapter](infrastructure/database/migrate.ts). Importing a module must never start a migration. Keep HTTP and application startup separate.
- **BE-701** Define tables in [the Drizzle schema](infrastructure/database/schema.ts). Run `mise run db:generate`, inspect the SQL, add explicit column grants and commit SQL and metadata together. Keep the [test-only rollback](infrastructure/database/__tests__/rollback.sql) and [migration target checks](infrastructure/database/migrate.ts) in sync. Preserve applied SQL files and journal entries. Use a single migrator client with explicit `SET ROLE mira_owner` and close it in a finally block. See [migrations](../docs/development/database.md#migrations).

- **BE-702** Wire the personal server in `app/server.ts` with the session HTTP adapter and sign-in store. Keep `http/character.ts` and the fixed-identity reader confined to synthetic checks until ownership is enforced. Use the explicit synthetic account seed only on isolated development or test data. Follow [runtime privileges](../docs/adr/0041-sign-in.md).

## Test ownership

- **BE-8** Follow the [testing guide](../docs/development/testing.md). Keep focused tests next to their owner in `__tests__/`. Run `mise run backend:test`. Test domain decisions directly, use cases with fake ports and HTTP mapping in process.
- **BE-9** Use isolated PostgreSQL for persistence, migrations and the API-to-database path. Check the new OpenAPI contract and its consumers together. Verify actual discovery and execution. Keep missing checks open.
- **BE-901** Run `mise run test:roles`, `mise run test:migration` and `mise run test:import` for changes to migrations or database permissions. Use the isolated Compose setup only. Check relational constraints with direct synthetic SQL and grants with actual logins.
