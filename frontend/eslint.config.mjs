import { images } from "./mondwacht.ts";
import { resolve } from "node:path";
import boundaries from "eslint-plugin-boundaries";
import { importX } from "eslint-plugin-import-x";
import ts from "typescript-eslint";
import vue from "vue-eslint-parser";

const resolver = {
  typescript: {
    alias: Object.fromEntries(
      images.map((image) => [image.alias + "$", [image.path]]),
    ),
    project: resolve(import.meta.dirname, "tsconfig.json"),
  },
};

const element = (type, pattern) => ({ type, pattern, partialMatch: false });
const app = { element: { type: "app" } };
const shared = { element: { type: "shared" } };
const sheet = { element: { type: "character-sheet" } };

export default [
  {
    files: ["src/**/*.{ts,vue}"],
    languageOptions: {
      parser: ts.parser,
      parserOptions: {
        parser: ts.parser,
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
        extraFileExtensions: [".vue"],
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
      "import-x/extensions": [".ts", ".vue"],
      "import-x/parsers-next": [
        { parser: ts.parser, extensions: [".ts"] },
        { parser: vue, extensions: [".vue"] },
      ],
      "boundaries/root-path": resolve(import.meta.dirname, ".."),
      "boundaries/elements": [
        element("app", "frontend/src/app"),
        element("shared", "frontend/src/shared"),
        element("character-sheet", "frontend/src/features/character-sheet"),
        element("mondwacht", "examples/mondwacht"),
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
            "NewExpression[callee.name='URL'] > MemberExpression.arguments > MetaProperty.object",
          message:
            "Use a static asset import instead of a module-relative URL.",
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
          policies: [
            { from: app, allow: { to: app } },
            ...images.map(({ file }) => ({
              from: sheet,
              allow: {
                to: {
                  element: {
                    type: "mondwacht",
                    fileInternalPath: "bilder/" + file,
                  },
                },
              },
            })),
            { from: [app, shared, sheet], allow: { to: shared } },
            {
              from: app,
              allow: {
                to: {
                  element: {
                    type: "character-sheet",
                    fileInternalPath: "index.ts",
                  },
                },
              },
            },
            {
              from: sheet,
              allow: {
                to: {
                  element: {
                    type: "character-sheet",
                    fileInternalPath: "!index.ts",
                  },
                },
              },
            },
            {
              from: {
                ...sheet,
                file: { path: "**/{__stories__,__tests__}/*.ts" },
              },
              allow: {
                to: {
                  element: { type: "mondwacht", fileInternalPath: "mira.json" },
                },
              },
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/**/*.vue"],
    languageOptions: {
      parser: vue,
      parserOptions: { parser: ts.parser },
    },
  },
];
