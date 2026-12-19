import assert from "node:assert/strict";
import { ESLint } from "eslint";
import { checkImport } from "./check-import.ts";

const eslint = new ESLint();
const filePath = "check-imports.ts";
for (const [source, expected] of [
  ['import { isEntry, type Entry } from "@mira/compendium-schema"', []],
  ['import { checkImport } from "./check-import.ts"', []],
  ['import "./eslint.config.mjs"', ["boundaries/dependencies"]],
  [
    'import type { Unchecked } from "./__tests__/unchecked-helper.mts"',
    ["boundaries/dependencies"],
  ],
  [
    'import {buildPackage} from "@mira/compendium-builder"',
    ["boundaries/dependencies"],
  ],
  [
    'import type {SourceFile} from "../compendium/builder/index.ts"',
    ["boundaries/dependencies"],
  ],
  [
    'type File = import("@mira/compendium-builder").SourceFile',
    ["boundaries/dependencies"],
  ],
  [
    'export {buildPackage as build} from "../compendium/builder/index.ts"',
    ["boundaries/dependencies"],
  ],
  [
    'void import("../compendium/builder/directory.ts")',
    ["boundaries/dependencies"],
  ],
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
  await checkImport(eslint, filePath, source, expected);
}

for (const source of [
  'export { default as config } from "./eslint.config.mjs"',
  'void import("./eslint.config.mjs")',
  'type Config = typeof import("./eslint.config.mjs")',
  'import {buildPackage} from "../compendium/builder/index.ts"',
  'export type {SourceFile as Input} from "@mira/compendium-builder"',
  'export * from "../compendium/builder/index.ts"',
  'type File = import("../compendium/builder/index.ts").SourceFile',
  'import { isEntry } from "@mira/compendium-schema"',
]) {
  await checkImport(eslint, "check-import.ts", source, [
    "boundaries/dependencies",
  ]);
}

assert.equal(
  import.meta.resolve("@mira/compendium-schema"),
  new URL("../compendium/schema/index.ts", import.meta.url).href,
);
assert.throws(
  () => import.meta.resolve("@mira/compendium-schema/references.ts"),
  { code: "ERR_PACKAGE_PATH_NOT_EXPORTED" },
);
