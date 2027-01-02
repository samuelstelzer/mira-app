import { nodeConfig } from "../eslint-node.mjs";
import boundaries from "eslint-plugin-boundaries";
import { importX } from "eslint-plugin-import-x";
import ts from "typescript-eslint";

const backend = (fileInternalPath) => ({
  element: { type: "backend", fileInternalPath },
});
const external = (source, internalPath) => ({
  module: { origin: "external", source, ...(internalPath && { internalPath }) },
});
const migration = backend("infrastructure/database/migrate.ts");
const owner = backend("infrastructure/database/owner.ts");
const reader = backend("infrastructure/database/rule-context.ts");
const rules = backend("application/rule-context.ts");
const seed = backend("infrastructure/database/seed.ts");
const schema = backend("infrastructure/database/schema.ts");
const command = backend("app/import-compendium.ts");
const installation = backend("application/install-package.ts");
const store = backend("infrastructure/database/package-store.ts");
const homebrew = backend("application/homebrew.ts");
const ownSchema = backend("infrastructure/compendium/homebrew.ts");
const artifact = backend("infrastructure/compendium/artifact.ts");
const countRoute = backend("http/correct-count.ts");
const countStore = backend("infrastructure/database/correct-count.ts");
const countCorrection = backend("application/correct-count.ts");
const equipment = backend("application/equipment.ts");
const character = backend("application/character.ts");
const contract = backend("infrastructure/character-contract.ts");
const correction = backend("application/correct-character.ts");
const correctionStore = backend("infrastructure/database/correct-character.ts");
const characterReader = backend("infrastructure/database/character.ts");
const itemOptions = backend("infrastructure/database/item-options.ts");
const characterSeed = backend("infrastructure/database/seed-character.ts");
const catalogue = backend("application/catalogue.ts");
const catalogueReader = backend("infrastructure/database/catalogue.ts");
const catalogueContract = backend("infrastructure/catalogue-contract.ts");
const catalogueRoute = backend("http/catalogue.ts");
const route = backend("http/character.ts");
const registrationInput = backend("application/registration-input.ts");
const registration = backend("application/registration.ts");
const registrationStore = backend("infrastructure/database/registration.ts");
const testMailbox = backend("infrastructure/test-mailbox.ts");
const approval = backend("infrastructure/database/registration-approval.ts");
const signIn = backend("application/sign-in.ts");
const sessionApi = backend("http/session.ts");
const sessionSecrets = backend("infrastructure/session-secrets.ts");
const sessionStore = backend("infrastructure/database/sign-in.ts");
const runtimePool = backend("infrastructure/database/runtime-pool.ts");
const accountSeed = backend("infrastructure/database/seed-sign-in.ts");
const openapi = backend("http/openapi.ts");
const database = external("drizzle-orm", [null, "node-postgres"]);
const artifactTest = backend(
  "infrastructure/compendium/__tests__/artifact.spec.ts",
);
const installationTest = backend(
  "application/__tests__/install-package.spec.ts",
);

export default [
  nodeConfig({
    directory: import.meta.dirname,
    ts,
    boundaries,
    importX,
    checkAllOrigins: true,
    policies: [
      {
        from: backend("app/__tests__/session-clock.ts"),
        allow: {
          to: [
            backend("app/server.ts"),
            { module: { origin: "core", source: "node:fs" } },
          ],
        },
      },
      {
        from: catalogueReader,
        allow: { to: [database, catalogue, runtimePool] },
      },
      {
        from: catalogueRoute,
        allow: {
          to: [
            external("fastify"),
            catalogue,
            catalogueContract,
            external("typebox", "value"),
          ],
        },
      },
      { from: catalogueContract, allow: { to: external("typebox", [null]) } },
      {
        from: backend("application/__tests__/catalogue.spec.ts"),
        allow: { to: [catalogue, external("vitest")] },
      },
      {
        from: backend("http/__tests__/catalogue.spec.ts"),
        allow: {
          to: [catalogueRoute, external("fastify"), external("vitest")],
        },
      },
      { from: character, allow: { to: [homebrew, rules] } },
      { from: correction, allow: { to: character } },
      {
        from: backend("application/__tests__/correct-character.spec.ts"),
        allow: { to: [correction, external("vitest")] },
      },
      {
        from: correctionStore,
        allow: {
          to: [
            database,
            characterReader,
            correction,
            contract,
            runtimePool,
            sessionStore,
            signIn,
            sessionSecrets,
          ],
        },
      },
      {
        from: backend("infrastructure/database/create-character.ts"),
        allow: {
          to: [
            database,
            characterReader,
            character,
            runtimePool,
            sessionStore,
            signIn,
            sessionSecrets,
          ],
        },
      },
      { from: countCorrection, allow: { to: equipment } },
      {
        from: equipment,
        allow: {
          to: { element: { type: "character", fileInternalPath: "index.ts" } },
          dependency: { source: "@mira/character-mechanics" },
        },
      },
      {
        from: backend("application/__tests__/equipment.spec.ts"),
        allow: { to: [equipment, external("vitest")] },
      },
      {
        from: backend("application/__tests__/character.spec.ts"),
        allow: { to: [character, external("vitest")] },
      },
      {
        from: contract,
        allow: {
          to: { element: { type: "character", fileInternalPath: "index.ts" } },
          dependency: { source: "@mira/character-mechanics" },
        },
      },
      { from: contract, allow: { to: external("typebox", [null, "value"]) } },
      {
        from: itemOptions,
        allow: {
          to: [
            external("drizzle-orm", [null]),
            external("typebox", "value"),
            homebrew,
            rules,
            contract,
            sessionSecrets,
            reader,
          ],
        },
      },
      {
        from: characterReader,
        allow: {
          to: [
            character,
            itemOptions,
            reader,
            contract,
            runtimePool,
            database,
            sessionStore,
            signIn,
            sessionSecrets,
          ],
        },
      },
      {
        from: characterSeed,
        allow: { to: [seed, owner, characterReader, database] },
      },
      { from: backend("app/seed-character.ts"), allow: { to: characterSeed } },
      {
        from: route,
        allow: {
          to: [
            external("fastify"),
            character,
            correction,
            contract,
            sessionApi,
          ],
        },
      },
      {
        from: openapi,
        allow: { to: [contract, catalogueContract, countRoute] },
      },
      {
        from: countRoute,
        allow: {
          to: [
            external("fastify"),
            external("typebox", [null, "value"]),
            sessionApi,
            countCorrection,
          ],
        },
      },
      {
        from: countStore,
        allow: {
          to: [
            database,
            runtimePool,
            characterReader,
            sessionStore,
            signIn,
            sessionSecrets,
            countCorrection,
            equipment,
          ],
        },
      },
      {
        from: backend("application/__tests__/correct-count.spec.ts"),
        allow: { to: [countCorrection, external("vitest")] },
      },
      {
        from: backend("http/__tests__/correct-count.spec.ts"),
        allow: { to: [countRoute, external("fastify"), external("vitest")] },
      },
      {
        from: backend("http/__tests__/character.spec.ts"),
        allow: {
          to: [
            route,
            openapi,
            character,
            contract,
            external("vitest"),
            { module: { origin: "core", source: "node:fs" } },
          ],
        },
      },
      {
        from: backend("app/server.ts"),
        allow: {
          to: [
            signIn,
            route,
            countRoute,
            countStore,
            characterReader,
            correctionStore,
            catalogueReader,
            catalogueRoute,
            backend("infrastructure/database/create-character.ts"),
            sessionApi,
            sessionStore,
            sessionSecrets,
            runtimePool,
            registration,
            registrationStore,
            testMailbox,
          ],
        },
      },
      {
        from: backend("infrastructure/database/__tests__/check-session.ts"),
        allow: {
          to: [sessionApi, sessionSecrets, sessionStore, signIn, runtimePool],
        },
      },
      {
        from: backend(
          "infrastructure/database/__tests__/check-registration.ts",
        ),
        allow: {
          to: [
            registration,
            registrationStore,
            sessionApi,
            sessionSecrets,
            sessionStore,
            signIn,
            runtimePool,
          ],
        },
      },
      { from: registration, allow: { to: [signIn, registrationInput] } },
      {
        from: backend("application/__tests__/registration-input.spec.ts"),
        allow: { to: [registrationInput, external("vitest")] },
      },
      {
        from: backend("application/__tests__/registration.spec.ts"),
        allow: { to: [registration, external("vitest")] },
      },
      {
        from: registrationStore,
        allow: { to: [database, runtimePool, registration, sessionSecrets] },
      },
      { from: testMailbox, allow: { to: registration } },
      { from: approval, allow: { to: [owner, registration, sessionSecrets] } },
      {
        from: backend("app/registration-approval.ts"),
        allow: { to: approval },
      },
      { from: backend("app/seed-sign-in.ts"), allow: { to: accountSeed } },
      { from: accountSeed, allow: { to: [owner, sessionSecrets] } },
      { from: runtimePool, allow: { to: external("pg") } },
      {
        from: sessionStore,
        allow: { to: [runtimePool, database, signIn, sessionSecrets] },
      },
      { from: sessionSecrets, allow: { to: signIn } },
      {
        from: backend("infrastructure/__tests__/damage-key.spec.ts"),
        allow: { to: [sessionSecrets, external("vitest")] },
      },
      {
        from: sessionApi,
        allow: { to: [external("fastify"), signIn, registration] },
      },
      {
        from: backend("application/__tests__/sign-in.spec.ts"),
        allow: { to: [signIn, external("vitest")] },
      },
      {
        from: backend("http/__tests__/session.spec.ts"),
        allow: { to: [signIn, sessionApi, external("vitest")] },
      },
      {
        from: backend("infrastructure/database/__tests__/read-character.ts"),
        allow: {
          to: [
            route,
            openapi,
            characterReader,
            runtimePool,
            sessionSecrets,
            external("typebox", "value"),
          ],
        },
      },
      {
        from: backend([
          "check-import*.ts",
          "app/*.ts",
          "infrastructure/**/*.ts",
        ]),
        allow: { to: { module: { origin: "core" } } },
      },
      { from: command, allow: { to: [artifact, store, installation] } },
      {
        from: store,
        allow: {
          to: [
            installation,
            external("pg"),
            external("drizzle-orm", [null, "node-postgres"]),
          ],
        },
      },
      {
        from: installationTest,
        allow: { to: [installation, external("vitest")] },
      },
      { from: artifactTest, allow: { to: [artifact, external("vitest")] } },
      {
        from: backend("check-import*.ts"),
        allow: { to: external("eslint") },
      },
      {
        from: backend("check-imports.ts"),
        allow: { to: backend("check-import.ts") },
      },
      { from: backend("app/migrate.ts"), allow: { to: migration } },
      { from: migration, allow: { to: [external("pg"), owner] } },
      { from: owner, allow: { to: external("pg") } },
      {
        from: reader,
        allow: {
          to: [
            rules,
            homebrew,
            ownSchema,
            external("pg"),
            external("drizzle-orm", [null, "node-postgres"]),
          ],
        },
      },
      {
        from: seed,
        allow: {
          to: [
            rules,
            homebrew,
            ownSchema,
            reader,
            owner,
            external("drizzle-orm", [null, "node-postgres"]),
          ],
        },
      },
      { from: backend("app/seed.ts"), allow: { to: seed } },
      {
        from: backend("application/__tests__/rule-context.spec.ts"),
        allow: { to: [rules, external("vitest")] },
      },
      {
        from: backend("infrastructure/database/__tests__/read-context.ts"),
        allow: { to: [rules, reader, homebrew] },
      },
      {
        from: migration,
        allow: {
          to: external("drizzle-orm", [
            "migrator",
            "node-postgres",
            "node-postgres/migrator",
          ]),
        },
      },
      {
        from: schema,
        allow: { to: external("drizzle-orm", [null, "pg-core"]) },
      },
      {
        from: homebrew,
        allow: { to: rules },
      },
      {
        from: backend("application/__tests__/homebrew.spec.ts"),
        allow: { to: [homebrew, external("vitest")] },
      },
      {
        from: backend("infrastructure/compendium/__tests__/homebrew.spec.ts"),
        allow: { to: [ownSchema, external("vitest")] },
      },
      { from: ownSchema, allow: { to: external("typebox", [null, "value"]) } },
      {
        from: [artifact, ownSchema],
        allow: {
          to: { element: { type: "schema", fileInternalPath: "index.ts" } },
          dependency: { source: "@mira/compendium-schema" },
        },
      },
    ],
  }),
];
