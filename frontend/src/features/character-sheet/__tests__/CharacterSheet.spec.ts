import { mount } from "@vue/test-utils";
import { expect, test } from "vitest";
import mira from "../../../../../examples/mondwacht/mira.json";
import CharacterSheet from "@/features/character-sheet/CharacterSheet.vue";
import { createSheetI18n } from "@/features/character-sheet/i18n";

function openSheet() {
  return mount(CharacterSheet, {
    props: { character: mira },
    global: { plugins: [createSheetI18n("de")] },
  });
}

test("zeigt den Namen und die Stufe der übergebenen Figur", () => {
  const sheet = openSheet();

  expect(sheet.get("h1").text()).toBe("Mira Thalwind");
  expect(sheet.text()).toContain("Stufe 5");
});

test("02 · Verbleibende TP als Zahlenpaar und Balken", () => {
  const sheet = openSheet();
  expect(sheet.text()).toContain("31 / 42");
  expect(sheet.get("progress").attributes()).toMatchObject({
    value: "31",
    max: "42",
  });
});

test("07 · Bildbeschreibungen wechseln die Sprache und behalten den Namen", () => {
  const view = mount(CharacterSheet, {
    props: { character: mira },
    global: { plugins: [createSheetI18n("en-GB")] },
  });
  const descriptions = view
    .findAll("img")
    .map((image) => image.attributes("alt"));
  expect(descriptions).toContain("Portrait of Mira Thalwind");
  expect(descriptions).toContain("Mira Thalwind on the road");
});
