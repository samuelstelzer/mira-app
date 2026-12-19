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

export default [
  nodeConfig({
    directory: import.meta.dirname,
    ts,
    boundaries,
    importX,
    checkAllOrigins: true,
    policies: [
      { allow: { to: { module: { origin: "core" } } } },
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
        from: backend("check-imports.ts"),
        allow: {
          to: { element: { type: "schema", fileInternalPath: "index.ts" } },
        },
      },
    ],
  }),
];
