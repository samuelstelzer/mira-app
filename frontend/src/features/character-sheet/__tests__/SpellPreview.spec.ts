import { mount } from "@vue/test-utils";
import { describe, it, expect, vi } from "vitest";
import { calculateCharacter, previewSpell } from "@mira/character-mechanics";
import { grantExample } from "@/features/character-sheet/__stories__/grantExample";
import CharacterSheet from "@/features/character-sheet/CharacterSheet.vue";
import { createSheetI18n } from "@/features/character-sheet/i18n";
import { createSheetBuilder } from "@/features/character-sheet/application/buildCharacterSheet";
vi.mock("@mira/character-mechanics", { spy: true });
describe("source-specific preview", () => {
  it("retains a preview for the exact acquisition among namesakes", async () => {
    const build = createSheetBuilder();
    const spells = grantExample.spells?.map((row) => ({
      ...row,
      sourceName: { de: "Funke" },
    }));
    const sheet = mount(CharacterSheet, {
      props: { character: build({ ...grantExample, spells }) },
      global: { plugins: [createSheetI18n("de")] },
    });
    try {
      await sheet.get("main button").trigger("click");
      const ember = () =>
        sheet.get(
          '[aria-label="Vorschau · Dämmerpfeil · Funke · Erwerb choice"]',
        );
      await ember().get("select").setValue("3");
      await sheet.setProps({
        character: build({
          ...grantExample,
          spells: spells?.slice().reverse(),
        }),
      });
      expect(ember().text()).toContain("6W8 + 2");
      expect(
        sheet
          .get('[aria-label="Vorschau · Dämmerpfeil · Funke · Erwerb second"]')
          .text(),
      ).toContain("2W8 + 2");
      await sheet.findAll("li button")[1]?.trigger("click");
      expect(
        sheet
          .get(
            'article [aria-label="Vorschau · Dämmerpfeil · Funke · Erwerb choice"]',
          )
          .text(),
      ).toContain("6W8 + 2");
    } finally {
      sheet.unmount();
    }
  });
  it("keeps the rank and payment option through reordering, a source change and return", async () => {
    vi.clearAllMocks();
    const original = structuredClone(grantExample);
    const build = createSheetBuilder();
    const sheet = mount(CharacterSheet, {
      props: { character: build(grantExample) },
      global: { plugins: [createSheetI18n("de")] },
    });
    try {
      await sheet.get("main button").trigger("click");
      const row = () =>
        sheet.findAll("li").find((item) => item.text().includes("Glutfunke"));
      const rank = () =>
        row()?.get<HTMLSelectElement>('[aria-label="Vorschaurang"]');
      const cost = () =>
        row()?.get<HTMLSelectElement>('[aria-label="Kostenoption"]');
      expect(rank()?.element.value).toBe("1");
      expect(cost()?.element.value).toBe("free");
      await rank()?.setValue("3");
      await cost()?.setValue("slot");
      expect(row()?.text()).toContain("6W8 + 2");
      expect(row()?.text()).toContain("Kein Platz für Rang 3");
      await row()?.get("button").trigger("click");
      const detail = () => sheet.get("article");
      const source = () => detail().get<HTMLSelectElement>("select");
      expect(detail().text()).toContain("6W8 + 2");
      expect(detail().text()).toContain("Kein Platz für Rang 3");
      expect(detail().text()).toContain("Verfügbar");
      await source().setValue(source().element.options[0]?.value);
      expect(detail().text()).not.toContain("6W8 + 2");
      expect(detail().text()).not.toContain("freie Nutzung");
      expect(detail().find('[aria-label="Kostenoption"]').exists()).toBe(false);
      await source().setValue(source().element.options[1]?.value);
      const changeRank = () => detail().get('[aria-label="Vorschaurang"]');
      await changeRank().setValue("5");
      expect(detail().text()).toContain("Rang durch die Quelle ausgeschlossen");
      expect(detail().text()).toContain("10W8 + 2");
      await changeRank().setValue("3");
      await sheet.setProps({
        character: build({
          ...grantExample,
          spells: grantExample.spells?.slice().reverse(),
        }),
      });
      await detail().get("button").trigger("click");
      expect(rank()?.element.value).toBe("3");
      expect(cost()?.element.value).toBe("slot");
      expect(calculateCharacter).toHaveBeenCalledTimes(1);
      expect(previewSpell).toHaveBeenCalled();
      expect(grantExample).toEqual(original);
    } finally {
      sheet.unmount();
    }
  });
  it.each([undefined, 0, 1])(
    "keeps the spell and both known costs without a preview at rank %s",
    (rank) => {
      const casting = grantExample.input.casting;
      if (!casting) throw Error();
      const data = {
        ...grantExample,
        spells: grantExample.spells?.map((row) => ({ ...row, rank })),
        input: {
          ...grantExample.input,
          casting: {
            ...casting,
            grants: casting.grants.map((g) => ({
              ...g,
              rank,
              rankDice: rank === 1 ? undefined : g.rankDice,
            })),
          },
        },
      };
      const sheet = mount(CharacterSheet, {
        props: {
          page: { spellId: "arrow", grantKey: "dusk", acquisitionId: "choice" },
          character: createSheetBuilder()(data),
        },
        global: { plugins: [createSheetI18n("de")] },
      });
      try {
        expect(sheet.get("article").text()).toContain(
          rank === undefined ? "Rang unbekannt" : "Rang " + rank,
        );
        expect(sheet.get("article").text()).toContain("Glutfunke");
        expect(sheet.get("article").text()).toContain(
          "1 freie Nutzung pro langer Rast oder 1 Zauberplatz",
        );
        expect(sheet.find('[aria-label="Vorschaurang"]').exists()).toBe(false);
      } finally {
        sheet.unmount();
      }
    },
  );
});
