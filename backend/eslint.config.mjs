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
const character = backend("application/character.ts");
const contract = backend("infrastructure/character-contract.ts");
const characterReader = backend("infrastructure/database/character.ts");
const characterSeed = backend("infrastructure/database/seed-character.ts");
const catalogue = backend("application/catalogue.ts");
const catalogueReader = backend("infrastructure/database/catalogue.ts");
const catalogueContract = backend("infrastructure/catalogue-contract.ts");
const catalogueRoute = backend("http/catalogue.ts");
const readerStore = backend("infrastructure/database/reader.ts");
const route = backend("http/character.ts");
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
      { from: catalogueReader, allow: { to: [database, catalogue] } },
      {
        from: readerStore,
        allow: {
          to: [
            characterReader,
            catalogueReader,
            database,
            external("pg"),
            character,
          ],
        },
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
      {
        from: backend("application/__tests__/character.spec.ts"),
        allow: { to: [character, external("vitest")] },
      },
      { from: contract, allow: { to: external("typebox", [null, "value"]) } },
      {
        from: characterReader,
        allow: { to: [character, reader, contract, database] },
      },
      {
        from: characterSeed,
        allow: { to: [seed, owner, characterReader, character, database] },
      },
      { from: backend("app/seed-character.ts"), allow: { to: characterSeed } },
      {
        from: route,
        allow: { to: [external("fastify"), character, contract] },
      },
      { from: openapi, allow: { to: [contract, catalogueContract] } },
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
        allow: { to: [route, readerStore, catalogueRoute] },
      },
      {
        from: backend("infrastructure/database/__tests__/read-character.ts"),
        allow: {
          to: [route, openapi, readerStore, external("typebox", "value")],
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
