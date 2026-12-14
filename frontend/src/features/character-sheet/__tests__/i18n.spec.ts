import { beforeEach, describe, expect, it } from "vitest";
import { createSheetI18n } from "@/features/character-sheet/i18n";

describe("createSheetI18n", () => {
  describe.each([
    ["en", "en"],
    ["en-GB", "en"],
    ["EN-US", "en"],
    ["de-DE", "de"],
    ["fr-FR", "de"],
    ["eng", "de"],
  ])("given browser language %s", (language, expected) => {
    let locale: string;
    beforeEach(() => {
      locale = createSheetI18n(language).global.locale.value;
    });

    it("selects English only for English language tags", () => {
      expect(locale).toBe(expected);
    });
  });
});
