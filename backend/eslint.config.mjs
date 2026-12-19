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
const schema = backend("infrastructure/database/schema.ts");
const command = backend("app/import-compendium.ts");
const installation = backend("application/install-package.ts");
const store = backend("infrastructure/database/package-store.ts");
const artifact = backend("infrastructure/compendium/artifact.ts");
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
      { from: migration, allow: { to: external("pg") } },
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
        from: artifact,
        allow: {
          to: { element: { type: "schema", fileInternalPath: "index.ts" } },
          dependency: { source: "@mira/compendium-schema" },
        },
      },
    ],
  }),
];
