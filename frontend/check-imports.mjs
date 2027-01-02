import assert from "node:assert/strict";
import { ESLint } from "eslint";
import config from "./eslint.config.mjs";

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

const vueScript = (source) => '<script setup lang="ts">' + source + "</script>";
const role = "mira/frontend-roles";
const boundary = "boundaries/dependencies";
await check(
  app,
  'import {AsyncCatalogue,AsyncNameSearch} from "@/features/catalogue/ui"',
);
await check(
  "src/features/catalogue/composables/useNameSearch.ts",
  'import {nameSearchQuery} from "@/features/catalogue/nameSearchQuery"',
);
await check(
  "src/features/catalogue/AsyncNameSearch.vue",
  vueScript(
    'import {nameSearchQuery} from "@/features/catalogue/nameSearchQuery"',
  ),
  role,
);
await check(
  "src/app/catalogueAdapter.ts",
  'import type {CatalogueSource} from "@/features/catalogue"',
);
await check(
  "src/app/catalogueAdapter.ts",
  'import {fetchCatalogue} from "@/app/api/catalogue"',
);
await check(
  app,
  'import {catalogueSourceKey} from "@/features/catalogue/catalogueSourceKey"',
  boundary,
  role,
);
await check(
  "src/features/catalogue/catalogueQuery.ts",
  'import "@/app/api/catalogue"',
  boundary,
  role,
);
await check(
  "src/features/catalogue/ports/catalogueSource.ts",
  'import "@/features/character-sheet/ports/characterSource"',
  boundary,
);
await check(
  "src/features/catalogue/ports/catalogueSource.ts",
  'import "@/features/character-sheet"',
  boundary,
  role,
);
const root = "src/features/character-sheet/";
const component = root + "CharacterHeader.vue";
const asyncView = root + "AsyncCharacterSheet.vue";
const appView = "src/app/PlayFrame.vue";
const fp1 = root + "index.ts";
const fp2 = root + "ui.ts";
const helper = root + "signedBonus.ts";
const port = root + "ports/characterSource.ts";
const key = root + "characterSourceKey.ts";
const client = "src/app/api/character.ts";
const adapter = "src/app/characterAdapter.ts";
const application = root + "application/buildCharacterSheet.ts";
const composable = root + "composables/useCharacterSheet.ts";
const mapper = root + "overview/characterSheetMapper.ts";
const model = root + "overview/characterSheetViewModel.ts";
const alias = "@/features/character-sheet";

await check(application, 'import {mapInventory} from "@/features/inventory"');
await check(
  component,
  vueScript('import {InventoryList} from "@/features/inventory/ui"'),
);
await check(
  component,
  vueScript('import {mapInventory} from "@/features/inventory"'),
  role,
);
await check(
  component,
  vueScript(
    'import InventoryList from "@/features/inventory/InventoryList.vue"',
  ),
  boundary,
);
await check(
  application,
  'import {mapInventory} from "@/features/inventory/inventoryMapper"',
  boundary,
);
await check(
  application,
  'import type {InventoryRowViewModel} from "../../inventory/inventoryRowViewModel"',
  boundary,
  role,
);
await check(
  "src/features/inventory/InventoryList.vue",
  vueScript('import {LanguageSwitch} from "@/features/character-sheet/ui"'),
  boundary,
  "import-x/no-cycle",
);
await check(
  "src/features/inventory/InventoryList.vue",
  vueScript('import {InventoryList} from "@/features/inventory/ui"'),
  boundary,
  "import-x/no-cycle",
);
await check(app, 'import {mapInventory} from "@/features/inventory"', boundary);
await check(application, 'import {mapSpellList} from "@/features/spells"');
await check(
  component,
  vueScript('import {SpellList} from "@/features/spells/ui"'),
);
await check(
  component,
  vueScript('import {mapSpellList} from "@/features/spells"'),
  role,
);
await check(
  component,
  vueScript('import SpellList from "@/features/spells/SpellList.vue"'),
  boundary,
);
await check(
  application,
  'import {mapSpellList} from "@/features/spells/spellListMapper"',
  boundary,
);
await check(
  "src/features/spells/SpellList.vue",
  vueScript('import {LanguageSwitch} from "@/features/character-sheet/ui"'),
  boundary,
  "import-x/no-cycle",
);
await check(
  "src/features/spells/SpellList.vue",
  vueScript('import {SpellList} from "@/features/spells/ui"'),
  boundary,
  "import-x/no-cycle",
);
await check(app, 'import {mapSpellList} from "@/features/spells"', boundary);
await check(
  app,
  'import {AsyncSignIn,sessionSourceKey} from "@/features/auth/ui"',
);
await check(
  "src/app/sessionAdapter.ts",
  'import type {SessionSource} from "@/features/auth"',
);
await check(
  "src/app/sessionAdapter.ts",
  'import {fetchSession} from "@/app/api/session"',
);
await check(app, 'import "@/features/auth/AsyncSignIn.vue"', boundary, role);
await check(
  "src/app/sessionAdapter.ts",
  'import type {SessionSource} from "@/features/auth/ports/sessionSource"',
  boundary,
  role,
);
await check(
  "src/features/auth/composables/useSignIn.ts",
  'import type {SessionSource} from "@/features/auth/ports/sessionSource"',
);
await check(
  "src/features/auth/composables/useSignIn.ts",
  'import "@/app/api/session"',
  boundary,
  role,
);
await check(
  "src/features/auth/composables/useSignIn.ts",
  'import "@/features/character-sheet"',
  boundary,
  role,
);
await check(feature, 'import "@/features/auth"', boundary, role);
await check(app, 'import "./characterAdapter"');
await check(
  app,
  'import {AsyncCharacterSheet} from "@/features/character-sheet/ui"',
);

for (const prefix of ["..", "@"]) {
  const entry = prefix + "/features/character-sheet";
  const spelling = prefix === ".." ? [role] : [];
  await check(app, 'import "' + entry + '"', ...spelling);
  await check(
    app,
    'import "' + entry + '/CombatStats.vue"',
    boundary,
    ...spelling,
  );
  await check(
    app,
    'import type {CharacterSource} from "' + entry + '/ports/characterSource"',
    boundary,
    role,
  );
}
await check(app, 'void import("@/features/character-sheet")');
await check(
  app,
  'void import("@/features/character-sheet/CombatStats.vue")',
  boundary,
);
await check(
  app,
  'export {default as CombatStats} from "@/features/character-sheet/CombatStats.vue"',
  boundary,
);
await check(
  app,
  'import {CharacterReadError,type CharacterSource} from "@/features/character-sheet"',
);
await check(
  app,
  'import {characterSourceKey} from "@/features/character-sheet/ui"',
);
await check(
  feature,
  'import "@/features/character-sheet/ports/characterSource"',
);
await check(
  port,
  'export { fetchCharacter as read } from "@/app/api/character"',
  boundary,
  role,
);
await check(
  feature,
  'import type {characterAdapter} from "@/app/characterAdapter"',
  boundary,
  role,
);
await check(feature, 'import "@/features/character-sheet"', boundary, role);
await check(
  feature,
  'import "@/features/character-sheet/ui"',
  boundary,
  role,
  "import-x/no-cycle",
);
await check(
  feature,
  'import "../../../../examples/mondwacht/mira.json"',
  boundary,
);
await check(feature, 'import "@/unknown"', "import-x/no-unresolved");
for (const name of ["mira", "reise", "tal"]) {
  await check(
    component,
    vueScript('import image from "@mondwacht/' + name + '.png"'),
  );
}
await check(adapter, 'import portrait from "@mondwacht/mira.png"');
await check(
  feature,
  'import "../../../../examples/mondwacht/bilder/karte.png"',
  boundary,
  role,
);
await check(
  feature,
  'import "@mondwacht/karte.png"',
  "import-x/no-unresolved",
  role,
);
await check(app, 'import "@mondwacht/mira.png"', boundary, role);
await check(
  feature,
  'new URL("../../../../examples/mondwacht/bilder/karte.png",import.meta.url)',
  "no-restricted-syntax",
);
await check(feature, 'void import("./"+name)', "no-restricted-syntax");
await check(feature, 'import.meta.glob("./*.ts")', "no-restricted-syntax");

// The selected symbol matters even when both share one entry.
await check(
  application,
  'import {mapCharacterSheet} from "@/features/character-sheet/overview/characterSheetMapper"',
);
await check(
  fp1,
  'export {mapCharacterSheet} from "@/features/character-sheet/overview/characterSheetMapper"',
);
await check(
  fp1,
  'export {characterQuery as load} from "./characterQuery"',
  role,
);
await check(
  fp1,
  'export * from "@/features/character-sheet/ports/characterSource"',
  role,
);
await check(
  fp1,
  'export type {CharacterSource as CharacterSheetViewModel} from "@/features/character-sheet/ports/characterSource"',
  role,
);
await check(
  fp1,
  'export {characterSourceKey} from "./characterSourceKey"',
  role,
);
await check(fp2, 'export {default as CombatStats} from "./CombatStats.vue"');
await check(fp2, 'export {characterSourceKey} from "./characterSourceKey"');
await check(fp2, 'export * from "./characterQuery"', role);
await check(
  appView,
  vueScript('import {LanguageSwitch} from "@/features/character-sheet/ui"'),
);
await check(
  appView,
  vueScript(
    'import type {CharacterSheetViewModel as Model} from "@/features/character-sheet"',
  ),
);
await check(
  appView,
  vueScript(
    'import {type CharacterSheetViewModel,mapCharacterSheet as convert} from "@/features/character-sheet"',
  ),
  role,
);
await check(
  appView,
  vueScript('import type {CharacterSource} from "@/features/character-sheet"'),
  role,
);
await check(key, 'import type {InjectionKey} from "vue"');
await check(
  key,
  'import type {CharacterSource} from "@/features/character-sheet/ports/characterSource"',
);
await check(
  key,
  'import {CharacterReadError} from "@/features/character-sheet/ports/characterSource"',
  role,
);
for (const file of [fp1, port, application, mapper, model]) {
  await check(file, 'import type {Ref} from "vue"', role);
  await check(
    file,
    'import type {characterSourceKey} from "@/features/character-sheet/characterSourceKey"',
    role,
  );
  await check(file, 'import type {Pinia} from "pinia"', role);
  await check(
    file,
    'import type {Component} from "@/features/character-sheet/CombatStats.vue"',
    role,
  );
}

// No executable imports outside the application.
const typed = 'import type {Ability} from "@mira/character-mechanics"';
const mixed =
  'import {type Ability,calculateCharacter as run} from "@mira/character-mechanics"';
for (const file of [
  client,
  adapter,
  port,
  feature,
  composable,
  application,
  mapper,
  model,
  asyncView,
  component,
]) {
  const script = (source) =>
    file.endsWith(".vue") ? vueScript(source) : source;
  await check(
    file,
    script(typed),
    ...([adapter, port, application, mapper].includes(file) ? [] : [role]),
  );
  await check(file, script(mixed), ...(file === application ? [] : [role]));
  await check(
    file,
    script(
      'export {calculateCharacter as run} from "@mira/character-mechanics"',
    ),
    role,
  );
}
for (const file of [component, asyncView]) {
  await check(
    file,
    vueScript('import type {Ability} from "@mira/creature-mechanics"'),
    role,
    boundary,
  );
  await check(
    file,
    vueScript('import {abilityModifier} from "@mira/creature-mechanics"'),
    role,
    boundary,
  );
  await check(
    file,
    vueScript('void import("@mira/character-mechanics")'),
    role,
  );
  await check(file, vueScript('import {useQuery} from "@pinia/colada"'), role);
  await check(file, vueScript('void fetch("/")'), "no-restricted-globals");
  await check(file, vueScript('import {signedBonus} from "./signedBonus"'));
}
await check(model, "type Value={readonly value:number}");
await check(
  model,
  'type V=import("@mira/character-mechanics").CharacterResult',
  role,
);
await check(
  model,
  'import type {mapCharacterSheet} from "./characterSheetMapper";type V=ReturnType<typeof mapCharacterSheet>',
  role,
);
await check(
  mapper,
  'import type {CharacterResult as Total} from "@mira/character-mechanics"',
  role,
);
await check(
  mapper,
  'import type {CharacterInput} from "@mira/character-mechanics"',
  role,
);
await check(
  application,
  'import "../../../../../mechanics/character/abilities.ts"',
  role,
  boundary,
);

// Only the feature composable joins the query and application.
for (const [file, allowed] of [
  [component, []],
  [asyncView, [composable]],
  [composable, [application, feature]],
  [feature, []],
  [application, []],
  [helper, []],
]) {
  for (const target of [application, feature, composable]) {
    if (target === file) continue;
    const source =
      'import "' + alias + "/" + target.slice(root.length, -3) + '"';
    await check(
      file,
      file.endsWith(".vue") ? vueScript(source) : source,
      ...(allowed.includes(target) ? [] : [role]),
      ...(target === composable && [feature, application].includes(file)
        ? ["import-x/no-cycle"]
        : []),
    );
  }
}
await check(helper, 'import {useQuery} from "@pinia/colada"', role);
await check(
  helper,
  'export {characterQuery as load} from "./characterQuery"',
  role,
);
await check(helper, 'void import("./characterQuery")', role);
await check(
  helper,
  'import type {CharacterSource} from "@/features/character-sheet/ports/characterSource"',
  role,
);
await check(composable, 'import {useQuery} from "@pinia/colada"');
await check(feature, 'import {defineQueryOptions} from "@pinia/colada"');
await check(client, 'void fetch("/")');
await check(composable, 'void fetch("/")', "no-restricted-globals");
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

await check(application, mixed + ";export {run as forward}", role);
await check(application, mixed + ";export const forward=run", role);
await check(
  composable,
  'export {createSheetBuilder as run} from "@/features/character-sheet/application/buildCharacterSheet"',
  role,
);
await check(
  application,
  'import type {Ability} from "../../../../../mechanics/character/index.ts"',
  role,
);
await check(
  component,
  vueScript(
    'import portrait from "../../../../examples/mondwacht/bilder/mira.png"',
  ),
  role,
);
await check(
  application,
  'import type {CharacterSource} from "@/features/character-sheet/ports/characterSource"',
);
await check(port, 'export type {InjectionKey as Container} from "vue"', role);

await check(
  fp2,
  'export {characterSourceKey as HiddenSourceKey} from "./characterSourceKey"',
  role,
);
await check(
  fp2,
  'export {signedBonus as createSheetI18n} from "./signedBonus"',
  role,
);
await check(
  appView,
  vueScript(
    'import {characterSourceKey as injection} from "@/features/character-sheet/ui"',
  ),
  role,
);
await check(
  component,
  vueScript('void import("@mira/creature-mechanics")'),
  role,
  boundary,
);
await check(
  component,
  vueScript(
    'import type {CharacterSource} from "@/features/character-sheet/ports/characterSource"',
  ),
  role,
);
await check(
  component,
  vueScript('import {useQuery} from "@pinia/colada"'),
  role,
);
await check(
  root + "__tests__/signedBonus.spec.ts",
  'import {signedBonus} from "../signedBonus"',
  role,
);
// Notes are not implemented yet. Check the configured allowance without
// creating placeholder features. Run a real import probe when notes ships.
const [{ rules }] = config;
const policies = rules["boundaries/dependencies"][1].policies;
const notes = policies.filter((p) => p.allow?.to?.element?.type === "notes");
assert.deepEqual(notes, [
  {
    from: { element: { type: "character-sheet" } },
    allow: {
      to: { element: { type: "notes", fileInternalPath: "{index,ui}.ts" } },
    },
  },
]);
await check(
  mapper,
  'import type { "CharacterResult" as Narrow } from "@mira/character-mechanics"',
  role,
);
await check(
  mapper,
  'import type { "Ability" as Score } from "@mira/character-mechanics"',
);
await check(
  appView,
  vueScript(
    'import { "characterSourceKey" as Component } from "@/features/character-sheet/ui"',
  ),
  role,
);
await check(
  appView,
  vueScript(
    'import { "LanguageSwitch" as Toggle } from "@/features/character-sheet/ui"',
  ),
);
await check(
  composable,
  'import {createSheetBuilder} from "@/features/character-sheet/application/buildCharacterSheet";export {createSheetBuilder as run}',
  role,
);
await check(
  composable,
  'import {characterQuery as read} from "@/features/character-sheet/characterQuery";export {read}',
  role,
);
await check(
  composable,
  'import {characterQuery as read} from "@/features/character-sheet/characterQuery";export function useSheet(source){return read(source)}',
);
for (const file of [component, asyncView, helper]) {
  const script = file === helper ? (s) => s : vueScript;
  await check(
    file,
    script('void document.defaultView?.fetch("/api/character")'),
    role,
    role,
  );
  await check(
    file,
    script('const view=document.defaultView; void view?.fetch("/")'),
    role,
    role,
  );
  await check(
    file,
    script('const {defaultView: view}=document; void view?.fetch("/")'),
    role,
    role,
  );
  await check(file, script('document.querySelector("button")?.focus()'));
}
await check(
  composable,
  'import {useQuery as load} from "@pinia/colada";export {load}',
  role,
);
await check(composable, 'export {useQuery} from "@pinia/colada"', role);
await check(
  composable,
  'import {characterQuery as read} from "@/features/character-sheet/characterQuery";export default read',
  role,
);
await check(composable, "const cache={fetch(){return 1}}; void cache.fetch()");
for (const declaration of [
  "export const load = q.characterQuery as typeof q.characterQuery",
  'const methods = q; export default methods["characterQuery"]',
  "export const {characterQuery: load} = q",
  "export const load = q?.characterQuery as typeof q.characterQuery",
  "export const {characterQuery: load = q.characterQuery} = q",
]) {
  await check(
    composable,
    'import * as q from "@/features/character-sheet/characterQuery";' +
      declaration,
    role,
  );
}
await check(
  composable,
  'import * as q from "@/features/character-sheet/characterQuery"; export function useSheet(read){return q.characterQuery(read)}',
);
for (const declaration of [
  "export const load = read",
  "export const load = read as typeof read",
  "export default read satisfies typeof read",
  "const load = <typeof read>read; export {load}",
  "const load = (read as typeof read) satisfies typeof read; export default load",
  "const load = read; export {load}",
]) {
  await check(
    composable,
    'import {characterQuery as read} from "@/features/character-sheet/characterQuery";' +
      declaration,
    role,
  );
}
for (const source of [
  'void document[`defaultView`]?.fetch("/")',
  'const key="defaultView" as const; void document[key]?.fetch("/")',
]) {
  await check(helper, source, role, role);
  await check(component, vueScript(source), role, role);
}
await check(
  helper,
  'const view=document["defaultView"]; const key="fetch"; void view?.[key]("/")',
  role,
  role,
);
for (const name of ["parent", "top", "frames", "opener"]) {
  const source = "void " + name + '?.fetch("/api/character")';
  // opener is untyped. The other globals are also checked as Window receivers.
  const expected = name === "opener" ? [] : [role];
  await check(helper, source, "no-restricted-globals", ...expected);
  await check(
    component,
    vueScript(source),
    "no-restricted-globals",
    ...expected,
  );
}
await check(
  helper,
  "function load(){const parent = {fetch(){}}; parent.fetch()}",
);
await check(
  helper,
  'void document.querySelector("iframe")?.contentWindow?.fetch("/")',
  role,
  role,
);
await check(
  helper,
  "const panel={contentWindow:1,opener:2}; void panel.contentWindow; void panel.opener",
);
await check(
  helper,
  "export interface Window { fetch(): number }; export function local(view: Window){return view.fetch()}",
);
for (const source of [
  'function load(view: Window) { return view.opener?.fetch("/") }',
  'function load<T extends Window>(view:T) { return view.fetch("/") }',
  'function load(view: Window) { return view.fetch("/") }',
  'function load({fetch}: WindowProxy){ return fetch("/") }',
  'function load(view: Window | null) { return view?.["fetch"]("/") }',
]) {
  await check(helper, source, role);
  await check(component, vueScript(source), role);
}
const testHelper = root + "__tests__/signedBonus.spec.ts";
await check(
  testHelper,
  'import type {Unchecked} from "./unchecked-helper.mts"',
  role,
);
for (const source of [
  'import "@/features/character-sheet/__tests__/unchecked-helper.mts"',
  'type Unchecked = import("@/features/character-sheet/__tests__/unchecked-helper.mts").Unchecked',
  'void import("@/features/character-sheet/__tests__/unchecked-helper.mts")',
  'export * from "@/features/character-sheet/__tests__/unchecked-helper.mts"',
])
  await check(helper, source, role, boundary);
