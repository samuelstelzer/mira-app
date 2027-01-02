import { mount } from "@vue/test-utils";
import { expect, it } from "vitest";
import CharacterEditor from "@/features/character-sheet/CharacterEditor.vue";
import CharacterCorrection from "@/features/character-sheet/CharacterCorrection.vue";
import { createSheetI18n } from "@/features/character-sheet/i18n";
import { levelView } from "@/features/character-sheet/application/levels";
import {
  previewScores,
  scoreDraft,
} from "@/features/character-sheet/application/correction";

it.each(["A\u2028B", "A\u2029B"])(
  "explains an unusable language before saving %#",
  (language) => {
    const editor = mount(CharacterEditor, {
      props: { draft: { name: "Nel", rules: true, language } },
      global: { plugins: [createSheetI18n("de")] },
    });
    try {
      expect(editor.get("button.save").attributes("disabled")).toBeDefined();
      expect(editor.get("[role=alert]").text()).toContain("Sprache");
    } finally {
      editor.unmount();
    }
  },
);
it("distinguishes a partial sheet's recorded maximum from both calculations", async () => {
  const classId = "paths:class:paladin:2024";
  const sheet = {
    kind: "partial" as const,
    initiative: "dexterity" as const,
    name: "Nel",
    edition: "2024",
    baseAbilities: { constitution: 10 },
    recordedMaximum: 17,
    health: { current: 17 },
    gainRule: {
      id: "hp",
      ability: "constitution" as const,
      gainMinimum: 1,
      firstLevel: "hitDieMaximum" as const,
    },
    classOptions: [{ id: classId, hitDie: 10 }],
    levels: [{ id: "first", classId }],
  };
  const current = scoreDraft(sheet);
  const fields = { ...current, constitution: "12" };
  const correction = mount(CharacterCorrection, {
    props: {
      current,
      levels: levelView(undefined, sheet),
      locked: false,
      stale: false,
      canSubmit: true,
      complete: false,
    },
    global: { plugins: [createSheetI18n("de")] },
  });
  try {
    expect(correction.get(".level-summary").text()).toMatch(
      /Berechnetes TP-Maximum\s*· 10.*Persönliches TP-Maximum\s*· 17/,
    );
    await correction.setProps({
      draft: {
        basis: "a".repeat(64),
        kind: "scores",
        original: current,
        fields,
      },
      preview: previewScores(sheet, fields),
    });
    expect(correction.get(".effect").text()).toMatch(
      /Berechnetes TP-Maximum\s*· 11.*Persönliches TP-Maximum\s*· 17/,
    );
  } finally {
    correction.unmount();
  }
});
