import { it, expect } from "vitest";
import { mira } from "@/features/character-sheet/__stories__/mira";
import {
  reviewScores,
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
it("retains a pending armor edit, rejects malformed drafts and recalculates only an explicit modifier", () => {
  const fields = { ...scoreDraft(mira), dexterity: "11" };
  const armor = { kind: "modifier" as const, value: "+2", source: "" };
  const pending = {
    basis: "a".repeat(64),
    kind: "scores",
    fields,
    original: scoreDraft(mira),
    armor,
    operation: "b".repeat(36),
  };
  expect(restoreCorrection(JSON.stringify(pending))).toMatchObject(pending);
  expect(() =>
    restoreCorrection(
      JSON.stringify({ ...pending, armor: { ...armor, value: 4 } }),
    ),
  ).toThrow();
  const saved = {
    ...mira,
    input: {
      ...mira.input,
      armorAdjustment: { kind: "total" as const, value: 21 },
    },
  };
  expect(previewScores(saved, fields)?.armor).toBe(21);
  expect(previewScores(saved, fields, undefined, armor)?.armor).toBe(17);
  expect(
    previewScores(saved, fields, undefined, { ...armor, kind: "calculated" })
      ?.armor,
  ).toBe(15);
  expect(
    previewScores(saved, fields, undefined, { ...armor, value: "2.3" }),
  ).toBeUndefined();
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

it("reviews only changed scores against the latest state without replaying the old request", () => {
  const original = scoreDraft(mira);
  const fields = { ...original, dexterity: "11", strength: "" };
  const current = { ...original, dexterity: "15", wisdom: "17" };
  const draft = {
    kind: "scores" as const,
    original,
    fields,
    basis: "old",
    decision: "conflict" as const,
  };
  expect(reviewScores(draft, current, "new")).toEqual({
    ...draft,
    decision: "reviewed",
    original: current,
    basis: "new",
    fields: { ...fields, wisdom: "17" },
  });
  expect(
    reviewScores({ ...draft, operation: "pending" }, current, "new"),
  ).toBeUndefined();
  expect(reviewScores(draft, current, "old")).toBeUndefined();
});

it.each(["A\u0000B", "\ud800", "\udfff"])(
  "blocks invalid armor source text %#",
  (source) => {
    expect(
      previewScores(mira, scoreDraft(mira), undefined, {
        kind: "modifier",
        value: "1",
        source,
      }),
    ).toBeUndefined();
  },
);

import { armorIssue } from "@/features/character-sheet/application/armor";
it("identifies malformed armor fields and counts Unicode characters", () => {
  const draft = {
    kind: "modifier" as const,
    value: "+2",
    source: "a".repeat(119) + "🛡",
  };
  expect(armorIssue(draft)).toBeUndefined();
  expect(armorIssue({ ...draft, source: draft.source + "x" })).toBe("source");
  expect(armorIssue({ ...draft, value: "2.5" })).toBe("value");
});

it("previews the equipped shield and walking speed for a partial sheet", () => {
  const sheet = {
    kind: "partial" as const,
    initiative: "dexterity" as const,
    baseAbilities: { dexterity: 22 },
    name: "Fen",
    edition: "2024",
    equipment: {
      species: mira.input.species,
      rules: mira.input.rules,
      items: [{ id: "gift", definitionId: "shield", equipped: true }],
      itemDefinitions: [{ id: "shield", armorClassBonus: 2 }],
    },
  };
  expect(previewScores(sheet, { dexterity: "20" })).toMatchObject({
    armor: 17,
    speed: 30,
  });
  expect(previewScores(sheet, { dexterity: "" })?.armor).toBeUndefined();
});
