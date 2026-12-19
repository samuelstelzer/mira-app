import { nodeConfig } from "../eslint-node.mjs";
import boundaries from "eslint-plugin-boundaries";
import { importX } from "eslint-plugin-import-x";
import ts from "typescript-eslint";

export default [
  nodeConfig({
    directory: import.meta.dirname,
    ts,
    boundaries,
    importX,
    policies: [
      {
        from: {
          element: { type: "backend", fileInternalPath: "check-imports.ts" },
        },
        allow: {
          to: { element: { type: "schema", fileInternalPath: "index.ts" } },
        },
      },
    ],
  }),
];
