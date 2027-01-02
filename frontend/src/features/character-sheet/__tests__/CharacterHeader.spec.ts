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
        bloodied: false,
      },
      global: { plugins: [createSheetI18n("de")] },
    });
  });
  afterEach(() => header.unmount());

  it("shows a decorative heart only with the supplied Bloodied hint", async () => {
    await header.setProps({ currentHitPoints: 1 });
    expect(header.text()).not.toContain("Bloodied");
    await header.setProps({ bloodied: true });
    const hint = header.get(".bloodied");
    expect(hint.text()).toBe("Bloodied");
    expect(hint.get("svg").attributes("aria-hidden")).toBe("true");
    const health = header.get(".health");
    expect(health.text()).not.toContain("Bloodied");
    expect(health.get(".saved").text()).toBe("Gespeichert");
    expect(health.get(".saved svg").attributes("aria-hidden")).toBe("true");
    await header.setProps({ bloodied: false });
    expect(header.find(".bloodied").exists()).toBe(false);
    expect(header.text()).toContain("Gespeichert");
  });

  it("shows all confirmed balances and the low health hint", async () => {
    await header.setProps({
      currentHitPoints: 0,
      temporaryHitPoints: 9,
      bloodied: true,
    });
    expect(header.findAll("b,strong").map((field) => field.text())).toEqual([
      "0",
      "42",
      "9",
    ]);
    expect(header.text()).toContain("Bloodied");
    expect(header.text()).toContain("Temporäre TP");
    expect(header.text()).toContain("Gespeichert");
  });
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
