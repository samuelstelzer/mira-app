import { mount, type VueWrapper } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createPinia } from "pinia";
import { PiniaColada } from "@pinia/colada";
import { calculateCharacter } from "@mira/character-mechanics";
import { personalCharacter } from "@/app/characterAdapter";
import { characterResponse } from "./characterResponse";
import PlayFrame from "@/app/PlayFrame.vue";
import {
  AsyncCharacterSheet,
  characterSourceKey,
  createSheetI18n,
} from "@/features/character-sheet/ui";
vi.mock("@mira/character-mechanics", { spy: true });

describe("PlayFrame", () => {
  let view: VueWrapper;
  const control = () => view.get('[role="switch"]');
  beforeEach(() => vi.clearAllMocks());

  describe("given an open character sheet", () => {
    beforeEach(async () => {
      vi.stubGlobal("fetch", async () =>
        Response.json(characterResponse(), {
          headers: {
            "X-Mira-Remaining-Ms": "10000",
            "X-Mira-Character": "b".repeat(64),
            "X-Mira-Basis": "d".repeat(64),
            "X-Mira-Damage-Key": "c".repeat(64),
            "X-Mira-Number": "1",
            "X-Mira-Start": "c".repeat(64),
          },
        }),
      );
      view = mount(PlayFrame, {
        global: {
          plugins: [createPinia(), PiniaColada, createSheetI18n("de")],
          provide: {
            [characterSourceKey]: personalCharacter({
              session: "a".repeat(64),
              notify: () => {},
            }),
          },
        },
        slots: { default: AsyncCharacterSheet },
      });
      await vi.waitFor(() => view.get("h1"));
    });
    afterEach(() => vi.unstubAllGlobals());
    it("reuses the calculation when switching themes", async () => {
      await control().trigger("click");
      expect(control().attributes("aria-checked")).toBe("false");
      expect(calculateCharacter).toHaveBeenCalledTimes(1);
    });
  });

  describe("given an initial light theme", () => {
    beforeEach(() => {
      view = mount(PlayFrame, {
        props: { initialTheme: "light" },
        global: { plugins: [createSheetI18n("de")] },
      });
    });
    it("starts with dark mode disabled", () => {
      expect(control().attributes("aria-checked")).toBe("false");
    });
  });
  afterEach(() => view.unmount());

  describe("given the default appearance", () => {
    beforeEach(() => {
      view = mount(PlayFrame, {
        global: { plugins: [createSheetI18n("de")] },
        slots: { default: "Mira Thalwind · 42" },
      });
    });
    it("starts in dark mode", () => {
      expect(control().attributes("aria-label")).toBe("Dunkelmodus");
      expect(control().attributes("aria-checked")).toBe("true");
    });

    describe("when switching to light mode", () => {
      beforeEach(async () => {
        await control().trigger("click");
      });

      it("disables dark mode and keeps the character", () => {
        expect(control().attributes("aria-checked")).toBe("false");
        expect(view.text()).toContain("Mira Thalwind · 42");
      });

      describe("when switching back", () => {
        beforeEach(async () => {
          await control().trigger("click");
        });

        it("restores dark mode", () => {
          expect(control().attributes("aria-checked")).toBe("true");
          expect(view.text()).toContain("Mira Thalwind · 42");
        });
      });

      describe("when switching language", () => {
        beforeEach(async () => {
          await view.get('button[lang="en"]').trigger("click");
        });

        it("translates the label and preserves light mode", () => {
          expect(control().attributes("aria-label")).toBe("Dark mode");
          expect(control().attributes("aria-checked")).toBe("false");
        });
      });
    });
  });
});
