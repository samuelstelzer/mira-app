import { mount, type VueWrapper } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import CharacterHeader from "@/features/character-sheet/CharacterHeader.vue";
import { createSheetI18n } from "@/features/character-sheet/i18n";

describe("CharacterHeader", () => {
  let header: VueWrapper;
  beforeEach(() => {
    header = mount(CharacterHeader, {
      props: {
        portraitUrl: "portrait.png",
        name: "Mira Thalwind",
        level: 5,
        maxHitPoints: 42,
      },
      global: { plugins: [createSheetI18n("de")] },
    });
  });
  afterEach(() => header.unmount());

  describe("when the identity changes", () => {
    beforeEach(async () => {
      await header.setProps({
        name: "Alva Westwind",
        level: 6,
        maxHitPoints: 48,
      });
    });
    it("updates the heading, level and portrait description together", () => {
      expect(header.text()).toContain("48");
      expect(header.get("h1").text()).toBe("Alva Westwind");
      expect(header.get("p").text()).toBe("Stufe 6");
      expect(header.get("img").attributes("alt")).toBe(
        "Porträt von Alva Westwind",
      );
    });
  });
});
