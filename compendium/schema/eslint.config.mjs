import { nodeConfig } from "../../eslint-node.mjs";
import boundaries from "eslint-plugin-boundaries";
import { importX } from "eslint-plugin-import-x";
import ts from "typescript-eslint";

// ESLint selector regexes use a slash as their closing delimiter.
const forbiddenSource = /^(?!\.|typebox(?:\x2f|$))/;
const dependencyMessage =
  "Schema modules only depend on TypeBox and local schemas.";

export default [
  nodeConfig({
    directory: import.meta.dirname,
    ts,
    boundaries,
    importX,
    policies: [],
  }),
  {
    files: ["**/*.ts"],
    ignores: ["**/*.spec.ts", "check-imports.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: forbiddenSource.source,
              message: dependencyMessage,
            },
          ],
        },
      ],
      "no-restricted-globals": ["error", "fetch", "process", "require"],
      "no-restricted-syntax": [
        "error",
        "ImportExpression",
        {
          selector: `TSImportType[source.value=${forbiddenSource}]`,
          message: dependencyMessage,
        },
        "CallExpression[callee.name='require']",
      ],
    },
  },
];
