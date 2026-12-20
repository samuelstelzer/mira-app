import { basename, resolve } from "node:path";
import { nodeConfig } from "../eslint-node.mjs";

export function mechanicsConfig(directory, plugins) {
  const role = basename(directory);
  const core = nodeConfig({
    directory,
    ...plugins,
    policies: [
      {
        from: { element: { type: role } },
        allow: { to: { element: { type: role, fileInternalPath: "**/*.ts" } } },
      },
      {
        from: { element: { type: "character" } },
        allow: {
          to: { element: { type: "creature", fileInternalPath: "index.ts" } },
        },
      },
    ],
  });
  core.settings["import/resolver"].typescript.alias[
    "@mira/compendium-schema$"
  ] = [resolve(directory, "../../compendium/schema/index.ts")];
  // Only sibling production helpers and the explicit public package are available.
  const forbidden =
    role === "character"
      ? /^(?!\.\x2f[\w-]+\.ts$|@mira\x2fcreature-mechanics$)/
      : /^(?!\.\x2f[\w-]+\.ts$)/;
  return [
    core,
    {
      files: ["**/*.ts"],
      ignores: ["**/__tests__/**", "check-imports.ts"],
      rules: {
        "no-restricted-imports": [
          "error",
          {
            patterns: [
              {
                regex: forbidden.source,
                message:
                  "Only import pure mechanics from a sibling or allowed public entry.",
              },
            ],
          },
        ],
        "no-restricted-globals": [
          "error",
          "fetch",
          "XMLHttpRequest",
          "WebSocket",
          "localStorage",
          "sessionStorage",
          "indexedDB",
          "globalThis",
          "window",
          "self",
          "process",
          "require",
          "Date",
          "Intl",
          "performance",
          "crypto",
          "Temporal",
          "setTimeout",
          "setInterval",
        ],
        "no-restricted-syntax": [
          "error",
          "ImportExpression",
          "TSImportEqualsDeclaration",
          "TSImportType",
          "ImportDeclaration[source.value='./check-imports.ts']",
          "ExportNamedDeclaration[source.value='./check-imports.ts']",
          "ExportAllDeclaration[source.value='./check-imports.ts']",
          "Identifier[name='Math']:not(MemberExpression[computed=false][property.name!='random'] > Identifier.object)",
        ],
      },
    },
  ];
}
