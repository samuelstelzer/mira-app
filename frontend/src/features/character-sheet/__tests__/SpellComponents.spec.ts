import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import { nera } from "@/features/character-sheet/__stories__/nera";
import CharacterSheet from "@/features/character-sheet/CharacterSheet.vue";
import { createSheetI18n } from "@/features/character-sheet/i18n";
import { createSheetBuilder } from "@/features/character-sheet/application/buildCharacterSheet";

function page(grantKey: string) {
  const grant = nera.spells?.find((row) => row.grantKey === grantKey);
  if (!grant) throw Error(grantKey);
  return { grantKey, spellId: grant.spellId, classId: grant.classId };
}

describe("Spell requirements on the sheet", () => {
  it.each([
    ["unknown", "Unbekannt"],
    ["notRequired", "Nicht erforderlich"],
    ["disputed", "Strittig"],
    ["restricted", "Aus Nutzungsgründen eingeschränkt"],
  ] as const)(
    "shows material status %s without a minimum or consumption",
    (status, label) => {
      const grant = nera.spells?.find((row) => row.grantKey === "guidingLight");
      if (!grant) throw Error();
      const components = {
        verbal: "required",
        somatic: "notRequired",
        material: { status },
      } as const;
      const spells = [{ ...grant, components }];
      const sheet = mount(CharacterSheet, {
        props: {
          character: createSheetBuilder()({ ...nera, spells }),
          page: page(grant.grantKey),
        },
        global: { plugins: [createSheetI18n("de")] },
      });
      try {
        const detail = sheet.get('[aria-label="Komponenten"]');
        expect(detail.findAll("dt").map((term) => term.text())).toEqual([
          "Verbal",
          "Gesten",
          "Material",
        ]);
        expect(detail.findAll("dd").map((value) => value.text())).toEqual([
          "Erforderlich",
          "Nicht erforderlich",
          label,
        ]);
      } finally {
        sheet.unmount();
      }
    },
  );
  it.each([
    ["guidingLight", "Sternensand", "Unbekannt", "Wird verbraucht"],
    ["sparks", "Feuerstein", "Strittig", "Unbekannt"],
    [
      "nightWatch",
      "Feder",
      "Aus Nutzungsgründen eingeschränkt",
      "Aus Nutzungsgründen eingeschränkt",
    ],
    ["moonTrace", "Kreide", "Nicht erforderlich", "Wird verbraucht"],
    ["hiddenPath", "Kristall", "5 GM", "Bleibt erhalten"],
  ] as const)(
    "keeps the minimum and consumption distinct for %s",
    (key, name, value, consumption) => {
      const sheet = mount(CharacterSheet, {
        props: { character: createSheetBuilder()(nera), page: page(key) },
        global: { plugins: [createSheetI18n("de")] },
      });
      try {
        const fields = Object.fromEntries(
          sheet
            .get("article")
            .findAll("dt")
            .map((term) => [
              term.text(),
              term.element.nextElementSibling?.textContent?.trim(),
            ]),
        );
        expect(fields).toMatchObject({
          Material: name,
          Mindestwert: value,
          Verbrauch: consumption,
        });
      } finally {
        sheet.unmount();
      }
    },
  );
  it("drops previous amounts and approved wording when changing spells", async () => {
    const sheet = mount(CharacterSheet, {
      props: {
        character: createSheetBuilder()(nera),
        page: page("hiddenPath"),
      },
      global: { plugins: [createSheetI18n("de")] },
    });
    try {
      expect(sheet.get("article").text()).toContain("5 GM");
      await sheet.setProps({ page: page("guidingLight") });
      const partial = sheet.get("article").text();
      expect(partial).not.toContain("GM");
      expect(partial).toContain("Sprich den Namen eines Sterns.");
      await sheet.setProps({ page: page("mistCall") });
      const minimal = sheet.get("article");
      expect(minimal.text()).toContain("Am See");
      expect(minimal.text()).not.toContain("Sternensand");
      expect(minimal.find("dl").exists()).toBe(false);
    } finally {
      sheet.unmount();
    }
  });
});
