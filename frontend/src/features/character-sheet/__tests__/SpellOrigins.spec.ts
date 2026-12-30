import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import { nera } from "@/features/character-sheet/__stories__/nera";
import CharacterSheet from "@/features/character-sheet/CharacterSheet.vue";
import { createSheetI18n } from "@/features/character-sheet/i18n";
import { createSheetBuilder } from "@/features/character-sheet/application/buildCharacterSheet";

describe("Material origins on the sheet", () => {
  function open() {
    return mount(CharacterSheet, {
      props: {
        character: createSheetBuilder()(nera),
        page: { classId: "ranger", grantKey: "guidingLight", spellId: "light" },
      },
      global: { plugins: [createSheetI18n("de")] },
    });
  }
  it("keeps the original and the conflicting publication separate from its correction", () => {
    const sheet = open();
    try {
      const detail = sheet.get("article");
      const [original, correction] = detail.findAll(
        "section[aria-label='Materialbelege'] > section",
      );
      expect(original?.text()).toContain("Trails at Night (2017)");
      expect(original?.text()).toContain("EN · Revision 1");
      expect(original?.text()).toContain("DE · Revision 2");
      expect(original?.text()).toContain("Der Sand bleibt zurück");
      expect(original?.text()).not.toContain("Redaktioneller Schluss");
      expect(correction?.text()).toContain("Night Notes (2021)");
      expect(correction?.text()).toContain("Offizielle Korrektur");
      expect(correction?.text()).toContain("Offizielle Klarstellung");
      expect(correction?.text()).toContain("Auch für einen zweiten Versuch");
      expect(correction?.text()).not.toContain("Der Sand bleibt zurück");
    } finally {
      sheet.unmount();
    }
  });
  it.each(["de", "en"])(
    "keeps a German location separate with only English wording in %s",
    (language) => {
      const spell = nera.spells?.find((row) => row.grantKey === "guidingLight");
      const publication = spell?.sources[0]?.publication;
      if (!spell || !publication) throw Error("Missing citation");
      const url = "https://example.test/17";
      const source = {
        publication,
        locations: { de: { section: "Himmelslichter", page: 17, url } },
        material: { kind: "original" as const, wordingEn: "It fades." },
      };
      const sheet = mount(CharacterSheet, {
        props: {
          character: createSheetBuilder()({
            ...nera,
            spells: [{ ...spell, sources: [source] }],
          }),
          page: {
            classId: "ranger",
            grantKey: "guidingLight",
            spellId: "light",
          },
        },
        global: { plugins: [createSheetI18n(language)] },
      });
      try {
        const detail = sheet.get("article");
        expect(detail.text()).toContain("EN · Revision 1");
        expect(detail.text()).toContain("DE · Revision 2");
        expect(detail.text()).toContain(
          language === "de"
            ? "Himmelslichter · S. 17"
            : "Himmelslichter · p. 17",
        );
        expect(detail.get("a").attributes("href")).toBe(url);
        expect(detail.text()).not.toContain(
          language === "de"
            ? "Veröffentlichte Übersetzung"
            : "Published translation",
        );
      } finally {
        sheet.unmount();
      }
    },
  );
  it("keeps the explanation when an optional link cannot resolve", () => {
    const spells = nera.spells?.map((spell) => ({
      ...spell,
      sources: spell.sources.map((source) => ({
        ...source,
        locations: { en: { section: "Sand", url: "retired:source" } },
      })),
    }));
    const sheet = mount(CharacterSheet, {
      props: {
        character: createSheetBuilder()({ ...nera, spells }),
        page: { classId: "ranger", grantKey: "guidingLight", spellId: "light" },
      },
      global: { plugins: [createSheetI18n("de")] },
    });
    try {
      expect(sheet.get("article").text()).toContain(
        "Der Verbrauch hängt nicht vom Treffer ab.",
      );
      expect(sheet.get("article").find("a").exists()).toBe(false);
    } finally {
      sheet.unmount();
    }
  });
});
