import { resolve } from "node:path";

const nodeElements = [
  { type: "backend", pattern: "backend", partialMatch: false },
  { type: "builder", pattern: "compendium/builder", partialMatch: false },
  { type: "schema", pattern: "compendium/schema", partialMatch: false },
];

// Each package loads its own plugins. The resolver alias gives forbidden
// imports a real target without adding the builder as a dependency.
export function nodeConfig({
  directory,
  ts,
  boundaries,
  importX,
  policies,
  checkAllOrigins = false,
}) {
  const resolver = {
    typescript: {
      project: resolve(directory, "tsconfig.json"),
      alias: {
        "@mira/character-mechanics$": [
          resolve(import.meta.dirname, "mechanics/character/index.ts"),
        ],
        "@mira/creature-mechanics$": [
          resolve(import.meta.dirname, "mechanics/creature/index.ts"),
        ],
        "@mira/compendium-builder$": [
          resolve(import.meta.dirname, "compendium/builder/index.ts"),
        ],
      },
    },
  };
  return {
    files: ["**/*.ts"],
    languageOptions: {
      parser: ts.parser,
      parserOptions: {
        projectService: true,
        tsconfigRootDir: directory,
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
      "boundaries/root-path": import.meta.dirname,
      "boundaries/elements": [
        ...nodeElements,
        {
          type: "creature",
          pattern: "mechanics/creature",
          partialMatch: false,
        },
        {
          type: "character",
          pattern: "mechanics/character",
          partialMatch: false,
        },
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
          selector: [
            "MemberExpression:matches([property.name='getBuiltinModule'], [property.value='getBuiltinModule'])",
            "ObjectPattern > Property:matches([key.name='getBuiltinModule'], [key.value='getBuiltinModule'])",
            "ImportSpecifier:matches([imported.name='getBuiltinModule'], [imported.value='getBuiltinModule'])",
            "ExportSpecifier:matches([local.name='getBuiltinModule'], [local.value='getBuiltinModule'])",
            "ExportAllDeclaration[source.value=/^(node:)?process$/]",
          ].join(", "),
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
        {
          default: "disallow",
          checkInternals: true,
          checkAllOrigins,
          policies: [
            // Only .ts helpers are themselves checked by this configuration.
            ...nodeElements
              .filter(({ type }) => type !== "backend")
              .map(({ type }) => ({
                from: { element: { type } },
                allow: {
                  to: { element: { type, fileInternalPath: "**/*.ts" } },
                },
              })),
            ...policies,
          ],
        },
      ],
    },
  };
}
