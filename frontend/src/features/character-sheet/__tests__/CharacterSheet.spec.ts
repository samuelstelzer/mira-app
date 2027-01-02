import { mount, type VueWrapper } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mira } from "@/features/character-sheet/__stories__/mira";
import { nera } from "@/features/character-sheet/__stories__/nera";
import CharacterSheet from "@/features/character-sheet/CharacterSheet.vue";
import { createSheetI18n } from "@/features/character-sheet/i18n";

import { createSheetBuilder } from "@/features/character-sheet/application/buildCharacterSheet";

describe("CharacterSheet", () => {
  it.each([
    ["de", "Angelegt · Bewegung +5 Fuß", "Abgelegt · Bewegung +5 Fuß inaktiv"],
    ["en", "Equipped · Speed +5 ft", "Unequipped · Speed +5 ft inactive"],
  ])(
    "labels the active and inactive pairs in %s",
    (language, active, inactive) => {
      const items = ["first", "second"].map((id) => ({
        id,
        definitionId: "moon-boots",
        equipped: id === "second",
      }));
      const sheet = mount(CharacterSheet, {
        props: {
          character: createSheetBuilder()({
            ...mira,
            inventory: items.map(({ id }) => ({ id, quantity: 1 })),
            input: { ...mira.input, items },
          }),
        },
        global: { plugins: [createSheetI18n(language)] },
      });
      try {
        const rows = sheet.findAll("li label");
        expect(rows[0]?.text()).toContain(inactive);
        expect(rows[1]?.text()).toContain(active);
      } finally {
        sheet.unmount();
      }
    },
  );
  it.each([
    ["de", "Pfeile", "Eigene Regel"],
    ["en", "Arrows", "Homebrew"],
  ])(
    "identifies namesakes in the list, draft and confirmation in %s",
    (language, label, origin) => {
      const name = { de: "Pfeile", en: "Arrows" };
      const itemOptions = ["type-000304", "type-000305"].map((id) => ({
        id,
        stackable: true,
        origin: "homebrew" as const,
        basis: id,
        name,
      }));
      const character = createSheetBuilder()({
        ...mira,
        itemOptions,
        inventory: itemOptions.map(({ id }, index) => ({
          id: "copy-" + index,
          definitionId: id,
          quantity: 3,
          basis: "original",
          name,
        })),
      });
      const sheet = mount(CharacterSheet, {
        props: {
          character,
          edits: [
            {
              item: "copy-0",
              before: 3,
              input: "1",
              total: 4,
              state: "draft",
              definitionId: "type-000304",
            },
          ],
          saved: { item: "copy-1", total: 3 },
        },
        global: { plugins: [createSheetI18n(language)] },
      });
      try {
        const variant = label + " · " + origin + " · ";
        const rows = sheet.findAll("li label");
        expect(rows[0]?.text()).toContain(variant + "000304");
        expect(rows[1]?.text()).toContain(variant + "000305");
        expect(sheet.get("form strong").text()).toContain(variant + "000304");
        expect(sheet.get(".saved").text()).toContain(variant + "000305");
      } finally {
        sheet.unmount();
      }
    },
  );
  describe("given identical swords with a shared ID suffix", () => {
    const first = "00000000-0000-4000-8000-000000000201";
    const second = "00000000-0000-4000-8001-000000000201";
    const build = createSheetBuilder();
    const sheetWith = (...ids: string[]) =>
      build({
        ...mira,
        inventory: ids.map((id) => ({
          id,
          quantity: 1,
          name: { de: "Langschwert", en: "Longsword" },
        })),
        input: {
          ...mira.input,
          items: ids.map((id) => ({
            id,
            definitionId: "blade",
            equipped: false,
          })),
          itemDefinitions: [{ id: "blade" }],
        },
      });
    let sheet: VueWrapper;
    beforeEach(() => {
      sheet = mount(CharacterSheet, {
        props: { character: sheetWith(first, second) },
        global: { plugins: [createSheetI18n("de")] },
      });
    });
    afterEach(() => sheet.unmount());
    it("distinguishes both copies before selection", () => {
      const labels = sheet.findAll("label").map((row) => row.text());
      expect(labels).toHaveLength(2);
      expect(labels[0]).not.toBe(labels[1]);
    });
    it("keeps the selected ID through reordering and reports its loss", async () => {
      await sheet.get('input[value="' + second + '"]').setValue();
      await sheet.setProps({ character: sheetWith(second, first) });
      expect(sheet.get("input:checked").attributes("value")).toBe(second);
      await sheet.setProps({ character: sheetWith(first) });
      expect(sheet.find("input:checked").exists()).toBe(false);
      expect(sheet.get('[role="status"]').text()).toContain(second);
      await sheet.get("input").setValue();
      expect(sheet.find('[role="status"]').exists()).toBe(false);
    });
    it("shows an empty inventory only for a sheet without rows", async () => {
      await sheet.setProps({ character: sheetWith() });
      expect(sheet.text()).toContain("Das Inventar ist leer.");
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

    it("uses the German name when the English translation is missing", async () => {
      await sheet.setProps({
        character: buildCharacterSheet({
          ...mira,
          inventory: [
            { id: "armor", quantity: 1, name: { de: "Lederrüstung" } },
            { id: "boots", quantity: 1 },
          ],
        }),
      });
      expect(sheet.get("li").text()).toContain("Lederrüstung");
    });

    it("localizes the placeholder on unnamed equipment", () => {
      expect(sheet.get("li").text()).toContain(
        language === "de" ? "Unbenannter Gegenstand" : "Unnamed item",
      );
    });

    it("keeps all values readable without optional media", async () => {
      await sheet.setProps({
        character: buildCharacterSheet({
          name: mira.name,
          input: mira.input,
          inventory: mira.inventory,
        }),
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
