import { it, expect } from "vitest";
import { mira } from "@/features/character-sheet/__stories__/mira";
import {
  scoreDraft,
  restoreCorrection,
  previewScores,
} from "@/features/character-sheet/application/correction";
it("recomputes the score and derived effects without changing its sources", () => {
  const edit = scoreDraft(mira);
  edit.dexterity = "11";
  const result = previewScores(mira, edit);
  expect(result?.totals.dexterity).toBe(14);
  expect(result?.totals.wisdom).toBe(15);
  expect(result?.initiative).toBe(2);
  expect(result?.armor).toBe(15);
  expect(result?.sources.dexterity).toEqual([
    { kind: "background", value: 2 },
    { kind: "level", level: 4, value: 1 },
  ]);
  expect(mira.input.baseAbilities.dexterity).toBe(13);
});
it("never guesses bases from totals", () => {
  expect(previewScores(mira, {})).toBeUndefined();
  expect(
    previewScores(mira, { ...scoreDraft(mira), strength: "1e1" }),
  ).toBeUndefined();
});

it("restores the rejection together with the editable input", () => {
  const original = scoreDraft(mira);
  const draft = {
    kind: "scores",
    basis: "a".repeat(64),
    original,
    fields: { ...original, dexterity: "11" },
    decision: "invalid",
  };
  expect(restoreCorrection(JSON.stringify(draft))).toMatchObject(draft);
});
