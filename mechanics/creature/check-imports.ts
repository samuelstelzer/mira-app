import assert from "node:assert/strict";
import { ESLint } from "eslint";

const eslint = new ESLint();
for (const [filePath, source, expected] of [
  ["index.ts", 'export {abilityModifier} from "./abilities.ts"', []],
  [
    "abilities.ts",
    'import type {CharacterInput} from "@mira/character-mechanics"',
    ["no-restricted-imports", "boundaries/dependencies"],
  ],
  [
    "abilities.ts",
    'export * from "../../compendium/schema/index.ts"',
    ["no-restricted-imports", "boundaries/dependencies"],
  ],
  [
    "abilities.ts",
    'import type {TSchema} from "typebox"',
    ["no-restricted-imports"],
  ],
  [
    "abilities.ts",
    'import { ref } from "vue"',
    ["no-restricted-imports", "import-x/no-unresolved"],
  ],
  [
    "abilities.ts",
    'import type {Character} from "../../frontend/src/features/character-sheet/index.ts"',
    ["no-restricted-imports", "boundaries/dependencies"],
  ],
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
  ["abilities.ts", "Math.floor(2.5)", []],
] as const) {
  const [result] = await eslint.lintText(source, { filePath });
  assert.ok(result);
  assert.deepEqual(
    result.messages.map((m) => m.ruleId),
    expected,
    filePath + " → " + source + " " + JSON.stringify(result.messages),
  );
}
