import { mount } from "@vue/test-utils";
import { expect, it } from "vitest";
import LevelEditor from "@/features/character-sheet/LevelEditor.vue";
import { createSheetI18n } from "@/features/character-sheet/i18n";
import { ranger } from "@/features/character-sheet/__stories__/ranger";
import { levelView } from "@/features/character-sheet/application/levels";
import type { LevelDraft } from "@/features/character-sheet/levelViewModel";
function alerts(edit: Partial<LevelDraft>) {
  const rows = levelView(undefined, ranger).saved.map((row, i) =>
    i === 3 ? { ...row, ...edit } : row,
  );
  const wrapper = mount(LevelEditor, {
    props: { rows, view: levelView(rows, ranger) },
    global: { plugins: [createSheetI18n("de")] },
  });
  return wrapper.findAll('[role="alert"]').map((node) => node.text());
}
it("marks the invalid distribution without blaming a valid hit point roll", () => {
  expect(alerts({ increases: { wisdom: 1, constitution: 2 } })).toEqual([
    "Verteile entweder +2 oder zweimal +1.",
  ]);
});
it("names an impossible fixed value separately from a roll", () => {
  expect(alerts({ fixed: true, roll: "47" })).toEqual([
    "Festwert von 1 bis 10",
  ]);
  expect(alerts({ roll: "47" })).toEqual(["Wurf von 1 bis 10"]);
});
