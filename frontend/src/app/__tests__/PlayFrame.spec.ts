import { mount, type VueWrapper } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import PlayFrame from "../PlayFrame.vue";
import { createSheetI18n } from "../../features/character-sheet";

describe("PlayFrame", () => {
  let view: VueWrapper;
  const control = () => view.get('[role="switch"]');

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
        slots: { default: "Mira Thalwind · 31 / 42" },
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
        expect(view.text()).toContain("Mira Thalwind · 31 / 42");
      });

      describe("when switching back", () => {
        beforeEach(async () => {
          await control().trigger("click");
        });

        it("restores dark mode", () => {
          expect(control().attributes("aria-checked")).toBe("true");
          expect(view.text()).toContain("Mira Thalwind · 31 / 42");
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
