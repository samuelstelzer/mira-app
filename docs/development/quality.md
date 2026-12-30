# Quality matrix

Run from the root with [project tools](tools.md) and `mise run dependencies`. Before installing, check project and global mise settings and installed versions. Review dependencies, pin the catalog and commit the shared lockfile. Recheck affected tasks after tool changes alone. Use identical mise tasks, paths, versions and options in hooks and CI. Keep fixes and formatting explicit. Never bypass checks. Keep persistent development servers out of hooks, checks and CI.

## Aggregate check

`mise run check` covers these tasks. Follow the [testing guide](testing.md) and record actual results and missing evidence for each decision and integration risk.

| Task                                                    | Coverage                                                                                                                                                    |
| ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `frontend:check`                                        | Vue type checks, ESLint, import boundaries, probes, Prettier, promises and non-null assertions                                                              |
| `frontend:build` and `storybook:build`                  | Production Vue and isolated components and stories with shared assets                                                                                       |
| `test:unit`                                             | Vitest and Vue Test Utils, controlled ports, mapper contracts and adapter errors                                                                            |
| `backend:check`                                         | Strict TypeScript for own code, ESLint, probes and Prettier. Optional Drizzle drivers require `skipLibCheck` for declarations.                              |
| `backend:test`                                          | Domain and fake-port cases, artifact errors, Homebrew metadata, indirect requirements, ambiguous IDs, HTTP mapping, method rejection and OpenAPI comparison |
| `schema:check` and `builder:check`                      | TypeScript, lint, dependency probes and formatting per package                                                                                              |
| `schema:test` and `builder:test`                        | Public schemas, extraction, manifest, sources, target validation, reproducible bytes and fixed reference hashes                                             |
| `character:test`, `creature:test` and `mechanics:check` | Calculations, sources, immutable inputs, production type checks, forbidden globals and package boundaries                                                   |

## Local startup checks

Run `mise run test:local` with PowerShell 7.4 or newer. These tests use temporary synthetic files to verify password and port handling for setup and dev. They stop before starting Docker or either server.

## Separate integration checks

Use Docker Compose with Linux containers and PowerShell 7.4 or newer. Tests generate distinct credentials, use the empty template, a random DB port and a fresh project. They remove only their own containers, network and volume. Never point them at manual development data.

- **Roles** Run `mise run test:roles` against fresh PostgreSQL. Verify login, owner switching, column grants, denied operations and access to subsequently added databases. The standalone `pwsh -NoProfile -File db/test-roles.ps1` needs no workspace dependencies.
- **Migration** Run `mise run test:migration`. Verify import without startup, rejection of foreign state and mismatched journals, forward application, repeat without changed rows including `xmin`, isolated rollback and reapplication. Check existing contexts, selections, characters, item constraints, package relationships across revisions and custom dependencies. Test ownership, new ungranted columns and direct SQL with real logins.
- **Import** Run `mise run test:import`. Build A, B and C twice. Check A, repeat A, conflict, B, repeat A. Verify rollback after writes, identical version names across namespaces, maximum schema version, and two grants retained in JSON with one `grantSpell` edge. Reject additions under a published key. Resolve shields before and after B. Verify missing Glimmer rollback, wrong type, foreign UUID, mismatched edge target, type and relationship independently. Preserve orphaned provenance. Check seed idempotence, conflicts, failed selections, process exit, rename and invalid snapshots through Fastify with the reader.
- **Spell citations** The [import test](../../backend/infrastructure/database/__tests__/test-citations.ps1) also builds each [Atlas fixture](../../compendium/fixtures/citations/) twice. Read the selected 2014 spell and publication together under 2024 rules. Check one reference for both localized locations, revised content in B and no fallback in C. Verify Homebrew accepts missing template provenance targets but rejects missing citation edges and unselected publications.
- **Application** Run `mise run test:e2e` with ports 13000 and 14173 free. Select a single case with `mise run test:e2e E2`. The [harness](../../frontend/e2e/test-app.ps1) migrates before starting servers. Use `mise run test:e2e sign-in` for the production entry, synthetic accounts, competing requests, deadline checks, lost responses, persisted session state and the registration lock during sign-out. Run `mise run test:e2e registration` for [approval, delivery, preview, competing completions and recovery after write or session failure](start.md#registration-test-mail) with a controlled clock, isolated database and private test mailbox. Sheet cases install C, prepare synthetic owners and use the same build and server. Run `mise run test:e2e return` for [session deadlines, interrupted recovery, account changes and suspension](../../frontend/e2e/session-return.spec.ts) with controlled server and browser clocks. Run `mise run test:e2e own` for [direct links, item parents, offline expiry, revocation and delayed responses](../../frontend/e2e/own-sheet.spec.ts). [Sheet tests](../../frontend/e2e/app.spec.ts), [sign-in tests](../../frontend/e2e/sign-in.spec.ts) and [sign-out tests](../../frontend/e2e/sign-out.spec.ts) check built Vue through Fastify and PostgreSQL. Compare rows including `xmin` after reload. Follow [sheet integration](sheet.md).
- **Stories** Run `mise run test:stories` with port 6006 free. Both browser suites need Chromium. Install when needed with `mise exec -- pnpm --dir frontend exec playwright install chromium`. Use `mise run storybook:dev` independently for [theme comparison](http://127.0.0.1:6006/?path=/story/design-theme--overview). Stop it before running tests.

### Registration fields

Under **Konto → Anmeldung** in Storybook, open the six examples starting with **Registrierung ·**. The [field stories](../../frontend/src/features/auth/__stories__/AsyncSignIn.stories.ts) show the email request and account creation with focus, field errors and pending submissions. The email field keeps its normal border on error. Invalid display name and password fields use an error border.

Run `mise run test:stories registration-fields` for the [field checks](../../frontend/e2e/registration-fields.spec.ts). They verify rendered styles and interaction in German and English, in both themes at 320 and 1280 pixels. Compare the full-page captures under `frontend/test-results/stories/` before and after a style change. Save the first set outside the output directory before rerunning. Use `mise run test:e2e registration` to verify the real form submissions.

## Import boundaries

For each new edge test both permission and rejection with real resolvers. Check rule identity and distinguish resolution failures. Inspect aliases, relative spelling, public exports, cycles and helpers. Prove valid intermediate edges independently. In backend, builder and schema test a permitted checked TypeScript helper and its forbidden outgoing import. Block unchecked extensions at the first edge.

Verify `@/*` maps to `./src/*` in [TypeScript](../../frontend/tsconfig.json), Vite resolves those paths, and Vue, Vitest, Storybook and ESLint agree. Allow the public sheet export and reject deep imports under both spellings. Limit static illustration aliases and SCSS to [approved files](../../frontend/mondwacht.ts). Check built app and stories at both widths including the full illustration. Verify both sides of any API change through the schema comparison and real browser path. Report [local, CI and staging evidence](../../planning/Roadmap.md#delivery-evidence) separately.
