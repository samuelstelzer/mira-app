import assert from "node:assert/strict";
import { withRuleContext } from "../rule-context.ts";
import {
  readStandardRules,
  requireDefinition,
} from "../../../application/rule-context.ts";

const id = "477ea8a2-8732-49e4-a6a2-e33dc9cf21db";
const read = () => withRuleContext((reader) => readStandardRules(reader, id));
if (process.argv[2] === "missing") {
  await assert.rejects(read, /Regelsatz fehlt/);
} else {
  const result = await read();
  assert.equal(result.revision, 1);
  assert.deepEqual(result.ruleSet, {
    identity: {
      id: "core:rule-set:standard:2024",
      type: "rule-set",
      edition: "2024",
    },
    version: { namespace: "core", version: "A" },
    data: { rules: { abilityScoreMaximum: "core:rule:ability-score-maximum" } },
  });
  assert.deepEqual(result.abilityScoreMaximum, {
    identity: {
      id: "core:rule:ability-score-maximum",
      type: "rule",
      edition: null,
    },
    version: { namespace: "core", version: "A" },
    data: { mechanic: "abilityScoreMaximum", default: 20 },
  });
  await assert.rejects(
    withRuleContext((reader) =>
      requireDefinition(reader, id, "core:spell:glimmer:2024", "spell"),
    ),
    /Pflichtdefinition fehlt/,
  );
  await assert.rejects(
    withRuleContext((reader) =>
      requireDefinition(reader, id, "core:spell:moonbeam:2024", "rule"),
    ),
    /Falscher Definitionstyp/,
  );
}
