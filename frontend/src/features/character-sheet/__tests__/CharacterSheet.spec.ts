import { mount, type VueWrapper } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import mira from "../../../../../examples/mondwacht/mira.json";
import CharacterSheet from "@/features/character-sheet/CharacterSheet.vue";
import { createSheetI18n } from "@/features/character-sheet/i18n";

describe("CharacterSheet", () => {
  describe.each([
    {
      language: "de",
      level: "Stufe 5",
      portrait: "Porträt von Mira Thalwind",
      journey: "Mira Thalwind auf Reisen",
    },
    {
      language: "en-GB",
      level: "Level 5",
      portrait: "Portrait of Mira Thalwind",
      journey: "Mira Thalwind on the road",
    },
  ])("given $language", ({ language, level, portrait, journey }) => {
    let sheet: VueWrapper;
    beforeEach(() => {
      sheet = mount(CharacterSheet, {
        props: { character: mira },
        global: { plugins: [createSheetI18n(language)] },
      });
    });
    afterEach(() => sheet.unmount());

    it("shows the character's name and level", () => {
      expect(sheet.get("h1").text()).toBe("Mira Thalwind");
      expect(sheet.text()).toContain(level);
    });

    it("describes both illustrations in the selected language", () => {
      const descriptions = sheet
        .findAll("img")
        .map((image) => image.attributes("alt"));
      expect(descriptions).toContain(portrait);
      expect(descriptions).toContain(journey);
    });
    it("shows remaining hit points as a fraction and a progress bar", () => {
      expect(sheet.text()).toContain("31 / 42");
      expect(sheet.get("progress").attributes()).toMatchObject({
        value: "31",
        max: "42",
      });
    });
  });
});
