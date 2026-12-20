import { describe, expect, it } from "vitest";
import { createSheetBuilder } from "@/features/character-sheet/application/buildCharacterSheet";
import { mira } from "@/features/character-sheet/__stories__/mira";

describe("buildCharacterSheet", () => {
  it("maps calculated values and media from independent inputs", () => {
    const buildCharacterSheet = createSheetBuilder();
    expect(buildCharacterSheet(mira)).toEqual({
      name: "Mira Thalwind",
      portraitUrl: mira.portraitUrl,
      illustrationUrl: mira.illustrationUrl,
      level: 5,
      maxHitPoints: 42,
      armorClass: 16,
      initiativeBonus: 3,
      speedFeet: 35,
      abilities: {
        strength: { score: 12, modifier: 1 },
        dexterity: { score: 16, modifier: 3 },
        constitution: { score: 14, modifier: 2 },
        intelligence: { score: 10, modifier: 0 },
        wisdom: { score: 15, modifier: 2 },
        charisma: { score: 8, modifier: -1 },
      },
    });
  });
});
