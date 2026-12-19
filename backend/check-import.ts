import assert from "node:assert/strict";
import type { ESLint } from "eslint";

export async function checkImport(
  eslint: ESLint,
  filePath: string,
  source: string,
  expected: readonly string[],
) {
  const [result] = await eslint.lintText(source, { filePath });
  assert.ok(result);
  assert.deepEqual(
    result.messages.map(({ ruleId }) => ruleId),
    expected,
    filePath + " → " + source + " " + JSON.stringify(result.messages),
  );
}
