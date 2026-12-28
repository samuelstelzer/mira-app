import { mount, type VueWrapper } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mira } from "@/features/character-sheet/__stories__/mira";
import { nera } from "@/features/character-sheet/__stories__/nera";
import CharacterSheet from "@/features/character-sheet/CharacterSheet.vue";
import { createSheetI18n } from "@/features/character-sheet/i18n";

import { createSheetBuilder } from "@/features/character-sheet/application/buildCharacterSheet";

describe("CharacterSheet", () => {
  describe("given a spell detail link", () => {
    it("restores the original search and prepared filter after editing beside the detail", async () => {
      const i18n = createSheetI18n("de");
      const sheet = mount(CharacterSheet, {
        props: { character: createSheetBuilder()(nera) },
        global: { plugins: [i18n] },
      });
      try {
        await sheet.get("main button").trigger("click");
        const search = sheet.get<HTMLInputElement>('input[type="search"]');
        const prepared = sheet.get<HTMLInputElement>('input[type="checkbox"]');
        await search.setValue("STERN");
        await prepared.setValue(true);
        await sheet.get("li button").trigger("click");
        await prepared.setValue(false);
        await search.setValue("Nebel");
        i18n.global.locale.value = "en";
        await sheet.get("article button").trigger("click");
        expect(search.element.value).toBe("STERN");
        expect(prepared.element.checked).toBe(true);
        expect(sheet.get('li button[aria-pressed="true"]').text()).toContain(
          "Starlight",
        );
        await search.setValue("Star");
        expect(sheet.get("li button").text()).toContain("Starlight");
      } finally {
        sheet.unmount();
      }
    });
    it.each([{}, { de: {} }])(
      "keeps the English page with its own book title when the German location is missing %j",
      (missing) => {
        const grant = nera.spells?.find((row) => row.grantKey === "mistCall");
        const publication = grant?.sources[0]?.publication;
        if (!grant || !publication) throw Error();
        const spells = [
          {
            ...grant,
            sources: [
              { publication, locations: { ...missing, en: { page: 48 } } },
            ],
          },
        ];
        const sheet = mount(CharacterSheet, {
          props: {
            character: createSheetBuilder()({ ...nera, spells }),
            page: { spellId: "mist", classId: "ranger", grantKey: "mistCall" },
          },
          global: { plugins: [createSheetI18n("de")] },
        });
        try {
          const detail = sheet.get("article").text();
          expect(detail).toContain("Trails at Night");
          expect(detail).not.toContain("Wege durch die Nacht");
          expect(detail).toContain("48");
          expect(detail).toContain("EN");
        } finally {
          sheet.unmount();
        }
      },
    );
    const target = {
      spellId: "light",
      classId: "ranger",
      grantKey: "guidingLight",
    };
    it.each([
      { spellId: "mist" },
      { classId: "other" },
      { grantKey: "hiddenPath" },
    ])("does not substitute a different grant for %j", (change) => {
      const sheet = mount(CharacterSheet, {
        props: {
          character: createSheetBuilder()(nera),
          page: { ...target, ...change },
        },
        global: { plugins: [createSheetI18n("de")] },
      });
      try {
        expect(sheet.get("article").text()).toContain(
          "Dieser Zauber ist auf dem Bogen nicht verfügbar.",
        );
        expect(sheet.get("article").text()).not.toContain("Sternenlicht");
      } finally {
        sheet.unmount();
      }
    });
    it("keeps a known rank zero and a link-only location readable", () => {
      const grant = nera.spells?.find(
        (row) => row.grantKey === target.grantKey,
      );
      const publication = grant?.sources[0]?.publication;
      if (!grant || !publication) throw Error();
      const url = "https://example.org/starlight";
      const spells = [
        {
          ...grant,
          rank: 0,
          sources: [{ publication, locations: { en: { url } } }],
        },
      ];
      const sheet = mount(CharacterSheet, {
        props: {
          character: createSheetBuilder()({ ...nera, spells }),
          page: target,
        },
        global: { plugins: [createSheetI18n("en")] },
      });
      try {
        expect(sheet.get("article").text()).toContain("Rank 0");
        expect(sheet.get("article a").attributes("href")).toBe(url);
      } finally {
        sheet.unmount();
      }
    });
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
        expect(sheet.get("article").text()).toContain("Nicht vorbereitet");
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
