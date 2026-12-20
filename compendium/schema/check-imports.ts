import assert from "node:assert/strict";
import { ESLint } from "eslint";

const eslint = new ESLint();
const filePath = "index.ts";
for (const [source, expected] of [
  ['import type { EntryReference } from "./references.ts"', []],
  [
    'import type { CharacterInput } from "@mira/character-mechanics"',
    ["no-restricted-imports", "boundaries/dependencies"],
  ],
  [
    'export * from "../../mechanics/creature/index.ts"',
    ["boundaries/dependencies"],
  ],
  ['import "./eslint.config.mjs"', ["boundaries/dependencies"]],
  [
    'import type { SourceFile } from "../builder/index.ts"',
    ["boundaries/dependencies"],
  ],
  [
    'export { buildPackage as build } from "../builder/index.ts"',
    ["import-x/no-cycle", "boundaries/dependencies"],
  ],
  [
    'type File = import("../builder/index.ts").SourceFile',
    ["boundaries/dependencies"],
  ],
  [
    'import "@mira/compendium-builder"',
    ["no-restricted-imports", "boundaries/dependencies"],
  ],
  [
    'import type * as Backend from "../../backend/check-imports.ts"',
    ["boundaries/dependencies"],
  ],
  [
    'export * from "../../backend/check-imports.ts"',
    ["boundaries/dependencies"],
  ],
  ['import "../../frontend/src/app/main.ts"', ["boundaries/dependencies"]],
  [
    'type Backend = typeof import("../../backend/check-imports.ts")',
    ["boundaries/dependencies"],
  ],
  ['import "node:fs"', ["no-restricted-imports"]],
  [
    'type Request = import("node:http").IncomingMessage',
    ["no-restricted-syntax"],
  ],
  ['type Schema = import("typebox").TSchema', []],
  ['type Values = typeof import("typebox/value")', []],
  ['type Link = import("./references.ts").EntryReference', []],
  [
    'import "./missing.ts"',
    ["import-x/no-unresolved", "boundaries/no-unknown-dependencies"],
  ],
] as const) {
  const [result] = await eslint.lintText(source, { filePath });
  assert.ok(result);
  assert.deepEqual(
    result.messages.map(({ ruleId }) => ruleId),
    expected,
    filePath + " → " + source + " " + JSON.stringify(result.messages),
  );
}
