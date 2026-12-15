import assert from "node:assert/strict";
import { ESLint } from "eslint";

const eslint = new ESLint();
const app = "src/app/main.ts";
const feature = "src/features/character-sheet/characterQuery.ts";
async function check(filePath, source, expected) {
  const [result] = await eslint.lintText(source, { filePath });
  const rules = result.messages.map((message) => message.ruleId);
  if (expected)
    assert.ok(
      rules.includes(expected),
      source + " " + JSON.stringify(result.messages),
    );
  else assert.deepEqual(result.messages, [], source);
}

for (const prefix of ["..", "@"]) {
  const entry = prefix + "/features/character-sheet";
  await check(app, 'import "' + entry + '"');
  await check(
    app,
    'import "' + entry + '/CombatStats.vue"',
    "boundaries/dependencies",
  );
}
await check(
  feature,
  'export {default as CombatStats} from "./CombatStats.vue"',
);
await check(
  app,
  'void import("@/features/character-sheet/CombatStats.vue")',
  "boundaries/dependencies",
);
await check(
  app,
  'export {default as CombatStats} from "@/features/character-sheet/CombatStats.vue"',
  "boundaries/dependencies",
);
await check(
  feature,
  'import type {characterAdapter} from "@/app/characterAdapter"',
  "boundaries/dependencies",
);
await check(
  feature,
  'import "@/features/character-sheet"',
  "boundaries/dependencies",
);
await check(
  feature,
  'import "../../../../examples/mondwacht/mira.json"',
  "boundaries/dependencies",
);
await check(feature, 'import "@/unknown"', "import-x/no-unresolved");
await check(feature, 'import portrait from "@mondwacht/mira.png"');
await check(feature, 'import "@mondwacht/karte.png"', "import-x/no-unresolved");
await check(app, 'import "@mondwacht/mira.png"', "boundaries/dependencies");
await check(
  feature,
  'new URL("../../../../examples/mondwacht/bilder/karte.png",import.meta.url)',
  "no-restricted-syntax",
);
