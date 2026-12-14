import { mount } from "@vue/test-utils";
import { expect, test } from "vitest";
import mira from "../../../../../examples/mondwacht/mira.json";
import CharacterSheet from "@/features/character-sheet/CharacterSheet.vue";

test("zeigt den Namen und die Stufe der übergebenen Figur", () => {
  const sheet = mount(CharacterSheet, { props: { character: mira } });

  expect(sheet.get("h1").text()).toBe("Mira Thalwind");
  expect(sheet.text()).toContain("Stufe 5");
});

test("02 · Verbleibende TP als Zahlenpaar und Balken", () => {
  const sheet = mount(CharacterSheet, { props: { character: mira } });
  expect(sheet.text()).toContain("31 / 42");
  expect(sheet.get("progress").attributes()).toMatchObject({
    value: "31",
    max: "42",
  });
});
