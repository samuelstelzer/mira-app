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
    ["notRequired", ""],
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
        expect(
          detail.findAll("button").map((btn) => btn.attributes("aria-label")),
        ).toEqual(["Verbal"]);
        expect(detail.text()).not.toMatch(
          /Gesten|Mindestwert|Verbrauch|Erforderlich/,
        );
        if (label) expect(detail.text()).toContain("Material · " + label);
        else expect(detail.text()).not.toContain("Material");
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
    ["moonTrace", "Kreide", "", "Wird verbraucht"],
    ["hiddenPath", "Kristall", "5 GM", "Bleibt erhalten"],
  ] as const)(
    "keeps the minimum and consumption distinct for %s",
    (key, name, value, consumption) => {
      const sheet = mount(CharacterSheet, {
        props: { character: createSheetBuilder()(nera), page: page(key) },
        global: { plugins: [createSheetI18n("de")] },
      });
      try {
        const section = sheet.get('[aria-label="Komponenten"]');
        expect(section.get("strong").text()).toBe(name);
        const info = section.text().replace(/\s/g, " ");
        if (value === "5 GM") {
          expect(info).toContain("Mindestens 5 GM");
          expect(section.get("span small").text()).toBe("GM");
        } else if (value) expect(info).toContain("Mindestwert · " + value);
        else expect(info).not.toContain("Mindestwert");
        expect(info).toContain(
          consumption === "Wird verbraucht" || consumption === "Bleibt erhalten"
            ? consumption
            : "Verbrauch · " + consumption,
        );
        expect(section.find("p svg").exists()).toBe(
          consumption === "Wird verbraucht",
        );
      } finally {
        sheet.unmount();
      }
    },
  );
  it("only declares confirmed absence and keeps unresolved components and German fallback text readable", async () => {
    const grant = nera.spells?.find((row) => row.grantKey === "guidingLight");
    if (!grant) throw Error();
    const absent = {
      verbal: "notRequired",
      somatic: "notRequired",
      material: { status: "notRequired" },
    } as const;
    const sheet = mount(CharacterSheet, {
      props: {
        character: createSheetBuilder()({
          ...nera,
          spells: [{ ...grant, components: absent }],
        }),
        page: page(grant.grantKey),
      },
      global: { plugins: [createSheetI18n("en")] },
    });
    try {
      const view = sheet.get('[aria-label="Components"]');
      expect(view.text()).toContain("No components required");
      await sheet.setProps({
        character: createSheetBuilder()({
          ...nera,
          spells: [
            {
              ...grant,
              components: {
                ...absent,
                verbal: "unknown",
                somatic: "disputed",
                displayWording: { de: "Ein Zeichen." },
              },
            },
          ],
        }),
      });
      const unresolved = sheet.get('[aria-label="Components"]');
      expect(unresolved.text()).toContain("Verbal · Unknown");
      expect(unresolved.text()).toContain("Somatic · Disputed");
      expect(unresolved.text()).not.toContain("No components required");
      expect(unresolved.findAll("button")).toHaveLength(0);
      expect(unresolved.get('blockquote[lang="de"]').text()).toContain(
        "DE · Ein Zeichen.",
      );
    } finally {
      sheet.unmount();
    }
  });
  it("drops previous amounts and approved wording when changing spells", async () => {
    const sheet = mount(CharacterSheet, {
      props: {
        character: createSheetBuilder()(nera),
        page: page("hiddenPath"),
      },
      global: { plugins: [createSheetI18n("de")] },
    });
    try {
      expect(sheet.get("article").text().replace(/\s/g, " ")).toContain("5 GM");
      await sheet.setProps({ page: page("guidingLight") });
      const partial = sheet.get("article").text();
      expect(partial).not.toContain("GM");
      expect(partial).toContain("Sprich den Namen eines Sterns.");
      await sheet.setProps({ page: page("mistCall") });
      const minimal = sheet.get("article");
      expect(minimal.text()).toContain("Am See");
      expect(minimal.text()).not.toContain("Sternensand");
      expect(minimal.find('[aria-label="Komponenten"]').exists()).toBe(false);
    } finally {
      sheet.unmount();
    }
  });
});
