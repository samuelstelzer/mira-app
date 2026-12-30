import { mount, type VueWrapper } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mira } from "@/features/character-sheet/__stories__/mira";
import { nera } from "@/features/character-sheet/__stories__/nera";
import CharacterSheet from "@/features/character-sheet/CharacterSheet.vue";
import { createSheetI18n } from "@/features/character-sheet/i18n";

import { createSheetBuilder } from "@/features/character-sheet/application/buildCharacterSheet";

describe("CharacterSheet", () => {
  it("keeps a removed rank identifiable and discardable", async () => {
    const sheet = mount(CharacterSheet, {
      props: {
        character: createSheetBuilder()(mira),
        previews: [
          {
            id: "old",
            state: "rejected",
            sameSession: true,
            pactSourceId: "old-pact",
            rank: 2,
            remaining: 1,
          },
        ],
      },
      global: { plugins: [createSheetI18n("de")] },
    });
    try {
      expect(sheet.text()).toContain(
        "Paktmagie · Grad 2 ist nicht mehr verfügbar",
      );
      await sheet.get(".discard").trigger("click");
      expect(sheet.emitted("resourceAction")).toEqual([
        [{ action: "discard", rank: 2, pactSourceId: "old-pact" }],
      ]);
    } finally {
      sheet.unmount();
    }
  });
  it("highlights a changed edition, recovery and capacity separately from an unchanged balance", async () => {
    const overview = createSheetBuilder()(mira);
    function character(
      edition: string,
      maximum: number,
      recovery: "long" | "shortOrLong",
    ) {
      return {
        ...overview,
        spellSlots: [
          {
            key: "shared",
            pool: "shared" as const,
            sources: [
              {
                id: "ranger" + edition,
                name: { de: "Waldläufer" },
                edition,
                recovery,
              },
            ],
            ranks: [{ rank: 1, remaining: 1, maximum }],
          },
        ],
      };
    }
    const sheet = mount(CharacterSheet, {
      props: { character: character("2024", 4, "long") },
      global: { plugins: [createSheetI18n("de")] },
    });
    try {
      await sheet.setProps({ character: character("2014", 3, "shortOrLong") });
      expect(sheet.findAll("mark").map((m) => m.text())).toEqual([
        "2014",
        "Erholung nach kurzer oder langer Rast",
        "von 3",
      ]);
      await sheet.setProps({ character: character("2014", 3, "shortOrLong") });
      expect(sheet.find("mark").exists()).toBe(false);
    } finally {
      sheet.unmount();
    }
  });
  describe("given two sources of the same spell", () => {
    it("keeps the selected grant when rows change order", async () => {
      const grant = nera.spells?.[0];
      if (!grant) throw Error();
      const build = createSheetBuilder();
      const spells = [grant, { ...grant, grantKey: "another", prepared: true }];
      const sheet = mount(CharacterSheet, {
        props: { character: build({ ...nera, spells }) },
        global: { plugins: [createSheetI18n("de")] },
      });
      try {
        await sheet.get("main button").trigger("click");
        await sheet.get("li button").trigger("click");
        await sheet.setProps({
          character: build({ ...nera, spells: [...spells].reverse() }),
        });
        expect(sheet.get('li button[aria-pressed="true"]').text()).toContain(
          "Nicht vorbereitet",
        );
      } finally {
        sheet.unmount();
      }
    });
  });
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
    const buildCharacterSheet = createSheetBuilder();
    let sheet: VueWrapper;
    beforeEach(() => {
      sheet = mount(CharacterSheet, {
        props: { character: buildCharacterSheet(mira) },
        global: { plugins: [createSheetI18n(language)] },
      });
    });
    afterEach(() => sheet.unmount());

    it("keeps all values readable without optional media", async () => {
      await sheet.setProps({
        character: buildCharacterSheet({ name: mira.name, input: mira.input }),
      });
      expect(sheet.find("img").exists()).toBe(false);
      expect(sheet.get("header").text()).toContain("42");
      expect(sheet.findAll("dd strong")).toHaveLength(6);
    });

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
