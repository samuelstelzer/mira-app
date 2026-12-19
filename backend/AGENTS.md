# TypeScript backend

Read the [repo rules](../AGENTS.md), [quality matrix](../instructions/quality.md) and [ADR 0004](../docs/adr/0004-backend.md). Run `mise run backend:check` from the repository root.

## Dependencies

- **BE1** Keep the backend independent of the frontend. Deny feature dependencies by default. Allow approved dependencies through public contracts only.
- **BE2** Keep shared code independent of features. Wire adapters explicitly in `app/`. Features must never import the composition root.
- **BE3** Keep domain logic and use cases independent of HTTP, storage and framework types. Isolate Fastify in startup and HTTP adapters. Keep database access inside infrastructure adapters.
- **BE4** Extend [ESLint](eslint.config.mjs) and [architecture probes](check-imports.ts) with each new boundary. Check resolved imports including types, re-exports, cycles and paths via helpers. Reject unknown local targets. Record gaps separately from type checks.
- **BE4a** Use ESM imports with literal targets. Avoid custom loaders. Do not import or re-export `node:module` or `module`, or access `process.getBuiltinModule`. These can load dependencies outside the import checks.
- **BE4b** Only the architecture probe currently imports `@mira/compendium-schema`. Grant access to its public entry point per adapter when introduced. Keep deep imports blocked. Consume JSON artifacts without importing builder code, including through helpers, types or re-exports. The ESLint alias in [the shared Node configuration](../eslint-node.mjs) only resolves the forbidden target.
- **BE4c** Keep local helpers in checked `.ts` files. Reject imports of unchecked formats such as `.mts` and `.mjs` at the first edge. The [unchecked helper](./__tests__/unchecked-helper.mts) is a resolver fixture for the negative probe only.
- **BE5** Enforce account and object access on the server. Use transactions where needed. Never log passwords, cookies or private content.
- **BE6** Name TypeScript modules for their operation, concept or adapter. Use English identifiers.
- **BE7** Add layers and packages only with their first use. The workspace starts with the typed architecture probes. Database access and HTTP arrive at their respective delivery stages.

## Test ownership

- **BE8** Follow the [testing guide](../instructions/testing.md). Keep focused tests next to their owner in `__tests__/`. Test domain decisions directly (BT1), use cases with fake ports (BT2) and HTTP mapping in process (BT3).
- **BE9** Use isolated PostgreSQL for persistence, migrations and the API-to-database path (BT4). Check the new OpenAPI contract and its consumers together (BT5). Verify actual discovery and execution. Keep missing checks open.
