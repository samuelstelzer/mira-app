import { mount } from "@vue/test-utils";
import { describe, it, expect } from "vitest";
import { grantExample } from "@/features/character-sheet/__stories__/grantExample";
import CharacterSheet from "@/features/character-sheet/CharacterSheet.vue";
import { createSheetI18n } from "@/features/character-sheet/i18n";
import { createSheetBuilder } from "@/features/character-sheet/application/buildCharacterSheet";

describe("one spell with several sources", () => {
  it("labels identical sources by grant or acquisition across reordering", async () => {
    const build = createSheetBuilder();
    const [ranger, ember, echo] = grantExample.spells ?? [];
    if (!ranger?.classId || !ember?.acquisitionId || !echo?.acquisitionId)
      throw Error();
    const spells = [
      ranger,
      { ...ranger, grantKey: "dawn" },
      { ...ember, acquisitionId: "00000000-0000-4000-8000-0000000a0106" },
      {
        ...echo,
        acquisitionId: "00000000-0000-4000-8000-0000000b0106",
        sourceName: ember.sourceName,
      },
    ];
    const sheet = mount(CharacterSheet, {
      props: { character: build({ ...grantExample, spells }) },
      global: { plugins: [createSheetI18n("de")] },
    });
    try {
      await sheet.get("main button").trigger("click");
      const labels = () =>
        sheet.findAll("li button small").map((el) => el.text());
      const expected = [
        "Pfadfinderin · Wahl dusk",
        "Pfadfinderin · Wahl dawn",
        "Glutfunke · Erwerb …a0106",
        "Glutfunke · Erwerb …b0106",
      ];
      expect(labels()).toEqual(expected.map((s) => s + " · 2024"));
      await sheet.findAll("li button")[2]?.trigger("click");
      const source = () => sheet.get<HTMLSelectElement>("article select");
      expect(Array.from(source().element.options, (o) => o.label)).toEqual(
        expected.map((s, i) => (i < 2 ? "Klasse · " : "Talent · ") + s),
      );
      await sheet.setProps({
        character: build({ ...grantExample, spells: [...spells].reverse() }),
      });
      expect(labels()).toEqual(expected.map((s) => s + " · 2024").reverse());
      expect(source().element.selectedOptions[0]?.label).toBe(
        "Talent · Glutfunke · Erwerb …a0106",
      );
    } finally {
      sheet.unmount();
    }
  });
  it("moves focus into the detail when switching through the adjacent list", async () => {
    const sheet = mount(CharacterSheet, {
      attachTo: document.body,
      props: { character: createSheetBuilder()(grantExample) },
      global: { plugins: [createSheetI18n("de")] },
    });
    try {
      await sheet.get("main button").trigger("click");
      await sheet.get("li button").trigger("click");
      const echo = sheet.findAll<HTMLButtonElement>("li button")[2];
      if (!echo) throw Error();
      echo.element.focus();
      await echo.trigger("click");
      expect(sheet.get("article").text()).toContain("Erfordert Stufe 7");
      expect(document.activeElement).toBe(sheet.get("article button").element);
    } finally {
      sheet.unmount();
    }
  });
  it("keeps keyboard focus on the source selector during a switch", async () => {
    const sheet = mount(CharacterSheet, {
      attachTo: document.body,
      props: { character: createSheetBuilder()(grantExample) },
      global: { plugins: [createSheetI18n("de")] },
    });
    try {
      await sheet.get("main button").trigger("click");
      await sheet.get("li button").trigger("click");
      const select = sheet.get<HTMLSelectElement>("article select");
      select.element.focus();
      await select.setValue(select.element.options[1]?.value);
      expect(document.activeElement).toBe(sheet.get("article select").element);
      expect(sheet.get("article").text()).toContain("Charisma");
    } finally {
      sheet.unmount();
    }
  });
  it.each([
    [
      "Pfadfinderin",
      "Weisheit",
      "+5",
      "Zauberplatz",
      "Kein Favorit",
      "Verfügbar",
    ],
    [
      "Glutfunke",
      "Charisma",
      "+6",
      "1 freie Nutzung pro langer Rast",
      "Favorit",
      "Verfügbar",
    ],
    [
      "Nachhall",
      "Charisma",
      "+6",
      "1 freie Nutzung pro langer Rast",
      "Favorit",
      "Erfordert Stufe 7",
    ],
  ])(
    "selects only the personal values of %s after reordering",
    async (name, ability, score, cost, favorite, availability) => {
      const build = createSheetBuilder();
      const sheet = mount(CharacterSheet, {
        props: { character: build(grantExample) },
        global: { plugins: [createSheetI18n("de")] },
      });
      try {
        await sheet.get("main button").trigger("click");
        const row = sheet
          .findAll("li button")
          .find((b) => b.text().includes(name));
        if (!row) throw Error(name);
        await row.trigger("click");
        await sheet.setProps({
          character: build({
            ...grantExample,
            spells: grantExample.spells?.slice().reverse(),
          }),
        });
        const detail = sheet.get("article");
        const select = detail.get<HTMLSelectElement>("select");
        expect(select.element.selectedOptions[0]?.textContent).toContain(name);
        for (const text of [ability, score, cost, favorite, availability])
          expect(detail.text()).toContain(text);
        expect(detail.text()).not.toContain(
          ability === "Charisma" ? "Weisheit" : "Charisma",
        );
        expect(detail.text().match(/Ein Pfeil aus Abendlicht/g)).toHaveLength(
          1,
        );
        if (name === "Nachhall")
          expect(detail.text()).toContain("Nicht verfügbar");
      } finally {
        sheet.unmount();
      }
    },
  );
});
