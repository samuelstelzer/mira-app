import assert from "node:assert/strict";
import { ESLint } from "eslint";

const eslint = new ESLint();
for (const [filePath, source, expected] of [
  ["index.ts", 'import {abilityModifier} from "@mira/creature-mechanics"', []],
  ["index.ts", 'export type {Ability} from "@mira/creature-mechanics"', []],
  ["index.ts", 'import type {CharacterInput} from "./input.ts"', []],
  [
    "input.ts",
    'export type {Entry as Model} from "@mira/compendium-schema"',
    ["no-restricted-imports", "boundaries/dependencies"],
  ],
  [
    "index.ts",
    'import type {Ability} from "../creature/abilities.ts"',
    ["no-restricted-imports", "boundaries/dependencies"],
  ],
  [
    "index.ts",
    'export * from "../creature/index.ts"',
    ["no-restricted-imports"],
  ],
  [
    "index.ts",
    'export * from "../../backend/application/homebrew.ts"',
    ["no-restricted-imports", "boundaries/dependencies"],
  ],
  [
    "index.ts",
    'import "./missing.ts"',
    ["import-x/no-unresolved", "boundaries/no-unknown-dependencies"],
  ],
  ["index.ts", 'import type {Ref} from "vue"', ["no-restricted-imports"]],
  [
    "index.ts",
    'type Schema = import("typebox").TSchema',
    ["no-restricted-syntax"],
  ],
  ["index.ts", 'import "node:fs"', ["no-restricted-imports"]],
  ["abilities.ts", 'void fetch("/")', ["no-restricted-globals"]],
  ["abilities.ts", "localStorage.clear()", ["no-restricted-globals"]],
  ["abilities.ts", "Date.now()", ["no-restricted-globals"]],
  [
    "abilities.ts",
    "new Intl.DateTimeFormat().format()",
    ["no-restricted-globals"],
  ],
  [
    "abilities.ts",
    "const format = Intl.DateTimeFormat().format; format()",
    ["no-restricted-globals"],
  ],
  ["abilities.ts", "Math.random()", ["no-restricted-syntax"]],
  ["abilities.ts", "const {random}=Math", ["no-restricted-syntax"]],
  ["abilities.ts", "Math.floor(1.5)", []],
] as const) {
  const [result] = await eslint.lintText(source, { filePath });
  assert.ok(result);
  assert.deepEqual(
    result.messages.map((m) => m.ruleId),
    expected,
    filePath + " → " + source + " " + JSON.stringify(result.messages),
  );
}
