import { mount, type VueWrapper } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import AbilityScore from "@/features/character-sheet/AbilityScore.vue";
import { createSheetI18n } from "@/features/character-sheet/i18n";

describe("AbilityScore", () => {
  describe.each([
    ["de", "GES", "Geschicklichkeit", "Modifikator −1, Wert 9"],
    ["en", "DEX", "Dexterity", "Modifier −1, score 9"],
  ])("given %s", (language, abbreviation, label, description) => {
    let ability: VueWrapper;

    beforeEach(() => {
      ability = mount(AbilityScore, {
        props: { name: "dexterity", score: 16, modifier: 3 },
        global: { plugins: [createSheetI18n(language)] },
      });
    });
    afterEach(() => ability.unmount());

    it("shows the abbreviation and provides the full ability name", () => {
      expect(ability.get("dt [aria-hidden=true]").text()).toBe(abbreviation);
      expect(ability.get("dt").text()).toContain(label);
    });

    it("renders a supplied modifier independently of the score", async () => {
      await ability.setProps({ modifier: 4 });
      expect(ability.get("strong").text()).toBe("+4");
    });
    describe("when the score changes", () => {
      beforeEach(async () => {
        await ability.setProps({ score: 9, modifier: -1 });
      });

      it("updates the visible modifier, score and screen reader text", () => {
        expect(ability.get("strong").text()).toBe("−1");
        expect(ability.get("dd span[aria-hidden=true]").text()).toBe("9");
        expect(ability.get("dd").text()).toContain(description);
      });
    });
  });
});
