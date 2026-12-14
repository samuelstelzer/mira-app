import { mount } from "@vue/test-utils";
import { expect, test } from "vitest";
import PlayFrame from "../PlayFrame.vue";
import { createSheetI18n } from "../../features/character-sheet";

test("06 · aktiver Modus und unveränderter Inhalt", async () => {
  const view = mount(PlayFrame, {
    props: { initialLight: true },
    global: { plugins: [createSheetI18n("de")] },
    slots: { default: "Mira Thalwind · 31 / 42" },
  });
  const control = view.get('[role="switch"]');
  expect(control.text()).toContain("Pergament");
  expect(control.attributes("aria-checked")).toBe("true");
  await control.trigger("click");
  expect(control.attributes("aria-checked")).toBe("false");
  expect(view.text()).toContain("Mira Thalwind · 31 / 42");
  await control.trigger("click");
  expect(control.attributes("aria-checked")).toBe("true");
});

test("07 · Sprache und Erscheinungsbild sind unabhängig", async () => {
  const view = mount(PlayFrame, {
    global: { plugins: [createSheetI18n("de")] },
  });
  const control = view.get('[role="switch"]');
  await control.trigger("click");
  await view.get('button[lang="en"]').trigger("click");
  expect(control.text()).toContain("Parchment");
  expect(control.attributes("aria-checked")).toBe("true");
});
