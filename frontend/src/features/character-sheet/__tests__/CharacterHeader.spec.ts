import { mount, type VueWrapper } from "@vue/test-utils";
import { ref } from "vue";
import { refreshKey } from "@/shared/refreshKey";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CharacterHeader from "@/features/character-sheet/CharacterHeader.vue";
import { createSheetI18n } from "@/features/character-sheet/i18n";

describe("CharacterHeader", () => {
  let header: VueWrapper;
  const snapshot = ref({});
  beforeEach(() => {
    header = mount(CharacterHeader, {
      attachTo: document.body,
      props: {
        portraitUrl: "portrait.png",
        name: "Mira Thalwind",
        level: 5,
        maxHitPoints: 42,
        bloodied: false,
      },
      global: {
        plugins: [createSheetI18n("de")],
        provide: {
          [refreshKey]: { snapshot: () => snapshot.value, locale: ref("de") },
        },
      },
    });
  });
  afterEach(() => header.unmount());

  it("exposes the saved hint when touch activation does not move focus", async () => {
    const saved = header.get("button.saved");
    await saved.trigger("click");
    expect(document.activeElement).toBe(saved.element);
    await saved.trigger("keydown.esc");
    expect(saved.classes()).toContain("dismissed");
  });

  it("shows a decorative heart only with the supplied Bloodied hint", async () => {
    await header.setProps({ currentHitPoints: 1 });
    expect(header.text()).not.toContain("Bloodied");
    await header.setProps({ bloodied: true });
    const hint = header.get(".bloodied");
    expect(hint.text()).toBe("Bloodied");
    expect(hint.get("svg").attributes("aria-hidden")).toBe("true");
    const health = header.get(".health");
    expect(health.text()).not.toContain("Bloodied");
    expect(health.get("button.saved").attributes("aria-label")).toBe(
      "Gespeichert",
    );
    expect(health.get(".saved svg").attributes("aria-hidden")).toBe("true");
    await header.setProps({ bloodied: false });
    expect(header.find(".bloodied").exists()).toBe(false);
    expect(header.get(".saved").attributes("aria-label")).toBe("Gespeichert");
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
    expect(header.get(".saved").attributes("aria-label")).toBe("Gespeichert");
  });
  it("distinguishes gains and losses for two seconds without guessing a direction for unknown HP", async () => {
    vi.useFakeTimers();
    try {
      await header.setProps({ currentHitPoints: 18 });
      expect(header.find("mark").exists()).toBe(false);
      snapshot.value = {};
      await header.setProps({
        currentHitPoints: 14,
        maxHitPoints: 45,
        temporaryHitPoints: 9,
      });
      expect(
        header.findAll("mark").map((el) => el.attributes("data-change")),
      ).toEqual(["down", "up", undefined]);
      expect(
        header
          .findAll("mark [role=img]")
          .map((el) => el.attributes("aria-label")),
      ).toEqual(["Gesunken", "Gestiegen"]);
      await vi.advanceTimersByTimeAsync(2000);
      expect(header.find("mark").exists()).toBe(false);
    } finally {
      vi.useRealTimers();
    }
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
