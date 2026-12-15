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
    it("shows only the maximum with no progress or session data", () => {
      expect(sheet.get("header").text()).toContain("42");
      expect(sheet.find("progress").exists()).toBe(false);
      expect(sheet.text()).not.toContain("31 /");
    });
    it("shows the three stats and six modifiers above the scores", () => {
      expect(
        sheet
          .findAll("dd")
          .slice(0, 3)
          .map((item) => item.text()),
      ).toEqual(["16", "+3", language === "de" ? "35 Fuß" : "35 ft"]);
      expect(sheet.findAll("dd strong").map((item) => item.text())).toEqual([
        "+1",
        "+3",
        "+2",
        "+0",
        "+2",
        "−1",
      ]);
      expect(
        sheet.findAll("dd span[aria-hidden]").map((item) => item.text()),
      ).toEqual(["12", "16", "14", "10", "15", "8"]);
    });
  });
});
