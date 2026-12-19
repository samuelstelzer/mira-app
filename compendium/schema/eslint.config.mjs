import { resolve } from "node:path";
import boundaries from "eslint-plugin-boundaries";
import { importX } from "eslint-plugin-import-x";
import ts from "typescript-eslint";

const resolver = { typescript: { project: "./tsconfig.json" } };
// ESLint selector regexes use a slash as their closing delimiter.
const forbiddenSource = /^(?!\.|typebox(?:\x2f|$))/;
const dependencyMessage =
  "Schema modules only depend on TypeBox and local schemas.";

export default [
  {
    files: ["**/*.ts"],
    languageOptions: {
      parser: ts.parser,
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    plugins: {
      "@typescript-eslint": ts.plugin,
      boundaries,
      "import-x": importX,
    },
    settings: {
      "import/resolver": resolver,
      "import-x/resolver": resolver,
      "import-x/extensions": [".ts"],
      "import-x/parsers-next": [{ parser: ts.parser, extensions: [".ts"] }],
      "boundaries/root-path": resolve(import.meta.dirname, "../.."),
      "boundaries/elements": [
        { type: "schema", pattern: "compendium/schema", partialMatch: false },
        { type: "backend", pattern: "backend", partialMatch: false },
        { type: "frontend", pattern: "frontend", partialMatch: false },
      ],
      "boundaries/dependency-nodes": [
        "import",
        "export",
        "dynamic-import",
        "require",
      ],
    },
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector:
            ":matches(ImportDeclaration, ExportNamedDeclaration, ExportAllDeclaration, ImportExpression)[source.value=/^(node:)?module$/]",
          message:
            "Use ESM imports. Loaders from node:module bypass dependency checks.",
        },
        {
          selector:
            "MemberExpression:matches([property.name='getBuiltinModule'], [property.value='getBuiltinModule'])",
          message: "Use ESM imports so built-in module access can be checked.",
        },
        {
          selector: "ImportExpression[source.type!='Literal']",
          message: "Use a string literal so the import target can be checked.",
        },
      ],
      "@typescript-eslint/no-floating-promises": "error",
      "@typescript-eslint/no-non-null-assertion": "error",
      "import-x/no-unresolved": "error",
      "import-x/no-cycle": ["error", { ignoreExternal: true }],
      "boundaries/no-unknown-files": "error",
      "boundaries/no-unknown-dependencies": "error",
      "boundaries/dependencies": [
        "error",
        { default: "disallow", policies: [] },
      ],
    },
  },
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
