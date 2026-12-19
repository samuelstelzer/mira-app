import assert from "node:assert/strict";
import { ESLint } from "eslint";

const eslint = new ESLint();
const app = "src/app/main.ts";
const feature = "src/features/character-sheet/characterQuery.ts";
async function check(filePath, source, ...expected) {
  const [result] = await eslint.lintText(source, { filePath });
  assert.deepEqual(
    result.messages.map((message) => message.ruleId).sort(),
    expected.sort(),
    filePath + " → " + source + " " + JSON.stringify(result.messages),
  );
}

await check(
  feature,
  'import "./__stories__/CharacterSheet.stories"',
  "boundaries/dependencies",
);
await check(
  feature,
  'import "@/features/character-sheet/__tests__/signedBonus.spec"',
  "boundaries/dependencies",
);
await check(
  app,
  'import "../../../backend/check-imports.ts"',
  "boundaries/dependencies",
);
await check(
  app,
  'import type { SourceFile } from "@mira/compendium-builder"',
  "boundaries/dependencies",
);
await check(
  feature,
  'export {buildPackage} from "../../../../compendium/builder/index.ts"',
  "boundaries/dependencies",
);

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
await check(app, 'void import("@/features/character-sheet")');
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
  app,
  'import { CharacterReadError, type CharacterSource } from "@/features/character-sheet"',
);
await check(
  app,
  'import { CharacterReadError, type CharacterSource } from "@/features/character-sheet/characterSource"',
  "boundaries/dependencies",
);
await check(
  app,
  'import type { CharacterSource } from "../features/character-sheet/characterSource"',
  "boundaries/dependencies",
);

// characterQuery → characterSource is legal. The second edge must stop the detour into app.
await check(feature, 'import "./characterSource"');
await check(
  "src/features/character-sheet/characterSource.ts",
  'export { fetchCharacter as read } from "@/app/api/character"',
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
  "import-x/no-cycle",
);
await check(
  feature,
  'import "../../../../examples/mondwacht/mira.json"',
  "boundaries/dependencies",
);
await check(feature, 'import "@/unknown"', "import-x/no-unresolved");
for (const name of ["mira", "reise", "tal"]) {
  await check(feature, `import image from "@mondwacht/${name}.png"`);
}
await check(
  feature,
  'import "../../../../examples/mondwacht/bilder/karte.png"',
  "boundaries/dependencies",
);
await check(feature, 'import "@mondwacht/karte.png"', "import-x/no-unresolved");
await check(app, 'import "@mondwacht/mira.png"', "boundaries/dependencies");
await check(
  feature,
  'new URL("../../../../examples/mondwacht/bilder/karte.png",import.meta.url)',
  "no-restricted-syntax",
);
await check(feature, 'void import("./" + name)', "no-restricted-syntax");
await check(feature, 'import.meta.glob("./*.ts")', "no-restricted-syntax");

const component = "src/features/character-sheet/CharacterHeader.vue";
await check(
  component,
  '<script setup lang="ts">import portrait from "@mondwacht/mira.png"</script><template><img :src="portrait"></template>',
);
for (const attribute of [
  "img src",
  "img srcset",
  "source srcset",
  "video poster",
  "image href",
  "use xlink:href",
]) {
  await check(
    component,
    `<template><div><${attribute}="../../../../examples/mondwacht/bilder/karte.png" /></div></template>`,
    "mira/component-sources",
  );
}
const landscape =
  '<style scoped lang="scss">header { background: url("@mondwacht/tal.png") }</style>';
await check(component, landscape);
await check("src/app/PlayFrame.vue", landscape, "mira/component-sources");
await check(
  component,
  '<script lang="ts" src="../../app/characterAdapter.ts"></script>',
  "mira/component-sources",
);
await check(
  component,
  '<style scoped lang="scss">header { background: url("../../../../examples/mondwacht/bilder/karte.png") }</style>',
  "mira/component-sources",
);

await check(
  app,
  'import type { Entry } from "@mira/compendium-schema"',
  "boundaries/dependencies",
);
await check(
  feature,
  'export {isEntry as validate} from "../../../../compendium/schema/index.ts"',
  "boundaries/dependencies",
);
await check(
  app,
  'import "@/../../compendium/schema/references.ts"',
  "boundaries/dependencies",
);
for (const file of [
  component,
  "src/features/character-sheet/AsyncCharacterSheet.vue",
  "src/app/PlayFrame.vue",
]) {
  for (const source of [
    'import type {Entry} from "@mira/compendium-schema"',
    'import {isEntry} from "@mira/compendium-schema"',
  ]) {
    await check(
      file,
      '<script setup lang="ts">' + source + "</script>",
      "boundaries/dependencies",
    );
  }
}
await check(
  app,
  'type Entry = import("@mira/compendium-schema").Entry',
  "boundaries/dependencies",
);
await check(
  "src/app/PlayFrame.vue",
  `<template><button @click="import('../../../compendium/schema/index.ts')">Test</button></template>`,
  "mira/component-sources",
);
