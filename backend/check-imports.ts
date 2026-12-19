import assert from "node:assert/strict";
import { ESLint } from "eslint";

const eslint = new ESLint();
const filePath = "check-imports.ts";
for (const [source, expected] of [
  ['import { isEntry, type Entry } from "@mira/compendium-schema"', []],
  [
    'export type { EntryReference as Link } from "../compendium/schema/references.ts"',
    ["boundaries/dependencies"],
  ],
  [
    'type Link = import("../compendium/schema/references.ts").EntryReference',
    ["boundaries/dependencies"],
  ],
  ['import "../compendium/schema/references.ts"', ["boundaries/dependencies"]],
  ['import type { ESLint } from "eslint"', []],
  ['import { resolve } from "node:path"', []],
  [
    'import { createRequire } from "node:module"; const load = createRequire(import.meta.url); load("../frontend/src/app/api/character.ts")',
    ["no-restricted-syntax"],
  ],
  [
    'import { createRequire as factory } from "module"',
    ["no-restricted-syntax"],
  ],
  [
    'export { createRequire as factory } from "node:module"',
    ["no-restricted-syntax"],
  ],
  ['void import("node:module")', ["no-restricted-syntax"]],
  ['process.getBuiltinModule("module")', ["no-restricted-syntax"]],
  ['const load = process["getBuiltinModule"]', ["no-restricted-syntax"]],
  [
    'void import("../frontend/src/app/api/character.ts")',
    ["boundaries/dependencies"],
  ],
  ['void import("../frontend/" + name)', ["no-restricted-syntax"]],
  [
    'import type { CharacterSource } from "../frontend/src/features/character-sheet/index.ts"',
    ["boundaries/dependencies"],
  ],
  [
    'export { fetchCharacter as read } from "../frontend/src/app/api/character.ts"',
    ["boundaries/dependencies"],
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

assert.equal(
  import.meta.resolve("@mira/compendium-schema"),
  new URL("../compendium/schema/index.ts", import.meta.url).href,
);
assert.throws(
  () => import.meta.resolve("@mira/compendium-schema/references.ts"),
  { code: "ERR_PACKAGE_PATH_NOT_EXPORTED" },
);
