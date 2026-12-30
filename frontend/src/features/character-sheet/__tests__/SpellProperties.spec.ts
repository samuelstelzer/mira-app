import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import { nera } from "@/features/character-sheet/__stories__/nera";
import CharacterSheet from "@/features/character-sheet/CharacterSheet.vue";
import { createSheetI18n } from "@/features/character-sheet/i18n";
import { createSheetBuilder } from "@/features/character-sheet/application/buildCharacterSheet";

function grant(key: string) {
  const row = nera.spells?.find((spell) => spell.grantKey === key);
  if (!row) throw Error(key);
  return row;
}
function page(key: string) {
  const { spellId, classId, grantKey } = grant(key);
  return { spellId, classId, grantKey };
}

describe("Spell properties on the sheet", () => {
  it("distinguishes no from unknown and keeps exceptions with the attack", async () => {
    const sheet = mount(CharacterSheet, {
      props: {
        character: createSheetBuilder()(nera),
        page: page("guidingLight"),
      },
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
        Wirkzeit: "1 Aktion",
        Reichweite: "18 m",
        Bereich: "Ein Ziel",
        Dauer: "1 Runde",
        Konzentration: "Nein",
        Ritual: "Unbekannt",
        Angriffsart: "Zauberfernangriff",
        Schadensarten: "Licht und Kälte",
        Heilung: "Keine",
        Bedingungen: "Bei einem Treffer",
      });
      expect(sheet.get("caption").text()).toBe(
        "Schadenswürfel vor Modifikatoren",
      );
      expect(sheet.get("article").text()).toContain(
        "Die Spiegelung ist kein zweites Ziel.",
      );
      await sheet.setProps({ page: page("hiddenPath") });
      const healing = sheet.get("article");
      expect(healing.text()).toContain("Trefferpunkte zurückgewinnen");
      expect(healing.text()).not.toContain("Zauberfernangriff");
      expect(healing.find("table").exists()).toBe(false);
    } finally {
      sheet.unmount();
    }
  });
  it("changes just one definition and keeps its citation without a description", async () => {
    const attack = grant("guidingLight");
    if (!attack.properties) throw Error("Missing attack");
    const spells = [
      {
        ...attack,
        properties: {
          ...attack.properties,
          description: "unknown" as const,
          range: { de: "77 m" },
        },
      },
      grant("hiddenPath"),
    ];
    const sheet = mount(CharacterSheet, {
      props: {
        character: createSheetBuilder()({ ...nera, spells }),
        page: page("guidingLight"),
      },
      global: { plugins: [createSheetI18n("de")] },
    });
    try {
      const detail = sheet.get("article");
      expect(detail.text()).toContain("77 m");
      expect(detail.text()).toContain("Himmelslichter");
      expect(detail.text()).not.toContain("Die Spiegelung");
      expect(
        detail.findAll("dt").find((term) => term.text() === "Beschreibung")
          ?.element.nextElementSibling?.textContent,
      ).toBe("Unbekannt");
      await sheet.setProps({ page: page("hiddenPath") });
      expect(sheet.get("article").text()).toContain("Berührung");
      expect(sheet.get("article").text()).not.toContain("77 m");
    } finally {
      sheet.unmount();
    }
  });
});
