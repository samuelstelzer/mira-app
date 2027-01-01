import { mount } from "@vue/test-utils";
import { expect, it } from "vitest";
import CharacterEditor from "@/features/character-sheet/CharacterEditor.vue";
import { createSheetI18n } from "@/features/character-sheet/i18n";
import { levelView } from "@/features/character-sheet/application/levels";

it.each(["rules", "invalid", "conflict"] as const)(
  "withdraws the level preview but keeps the class after a first-save rejection (%s)",
  async (state) => {
    const classId = "core:class:ranger:2024";
    const levels = [{ id: "one", classId, roll: "", adjustment: "" }];
    const draft = { name: "Nel", rules: true, levels };
    const editor = mount(CharacterEditor, {
      props: { draft, levels: levelView(levels) },
      global: { plugins: [createSheetI18n("de")] },
    });
    expect(editor.find(".level-summary").exists()).toBe(true);
    await editor.setProps({ state });
    expect(editor.find(".level-summary").exists()).toBe(false);
    expect(editor.get("select").element.value).toBe(classId);
    if (state !== "conflict") {
      for (const unavailable of ["offline", "refreshing", "peer"] as const) {
        await editor.setProps({ unavailable });
        expect(
          editor.get<HTMLButtonElement>("button.save").element.disabled,
        ).toBe(true);
        expect(editor.find(".level-summary").exists()).toBe(false);
      }
      await editor.setProps({ unavailable: undefined });
      expect(
        editor.get<HTMLButtonElement>("button.save").element.disabled,
      ).toBe(false);
      expect(editor.find(".level-summary").exists()).toBe(false);
    }
    await editor.setProps({
      state: undefined,
      draft: { ...draft, name: "Nela" },
    });
    expect(editor.find(".level-summary").exists()).toBe(true);
    editor.unmount();
  },
);
