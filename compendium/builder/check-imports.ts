import assert from "node:assert/strict";
import { ESLint } from "eslint";

const eslint = new ESLint();
const filePath = "index.ts";
for (const [source, expected] of [
  ['import { isEntry, type Entry } from "@mira/compendium-schema"', []],
  ['import "./eslint.config.mjs"', ["boundaries/dependencies"]],
  [
    'import { reference } from "../schema/references.ts"',
    ["boundaries/dependencies"],
  ],
  [
    'export type { EntryReference as Link } from "../schema/references.ts"',
    ["boundaries/dependencies"],
  ],
  [
    'type Link = import("../schema/references.ts").EntryReference',
    ["boundaries/dependencies"],
  ],
  ['void import("../schema/references.ts")', ["boundaries/dependencies"]],
  ['import "../../backend/check-imports.ts"', ["boundaries/dependencies"]],
  ['import "../../frontend/src/app/main.ts"', ["boundaries/dependencies"]],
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
assert.equal(
  import.meta.resolve("@mira/compendium-schema"),
  new URL("../schema/index.ts", import.meta.url).href,
);
assert.throws(
  () => import.meta.resolve("@mira/compendium-schema/references.ts"),
  { code: "ERR_PACKAGE_PATH_NOT_EXPORTED" },
);
