import mira from "../../../../../examples/mondwacht/mira.json";
import { PiniaColada } from "@pinia/colada";
import { mount } from "@vue/test-utils";
import { createPinia } from "pinia";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AsyncCharacterSheet from "@/features/character-sheet/AsyncCharacterSheet.vue";
import LanguageSwitch from "@/features/character-sheet/LanguageSwitch.vue";
import { createSheetI18n } from "@/features/character-sheet/i18n";
import {
  CharacterReadError,
  characterSourceKey,
  type Character,
  type CharacterSource,
} from "@/features/character-sheet/characterSource";

function openSheet(
  read: CharacterSource["read"],
  i18n: ReturnType<typeof createSheetI18n>,
) {
  return mount(
    {
      components: { LanguageSwitch, AsyncCharacterSheet },
      template: "<LanguageSwitch/><AsyncCharacterSheet/>",
    },
    {
      global: {
        plugins: [createPinia(), PiniaColada, i18n],
        provide: { [characterSourceKey]: { read } },
      },
    },
  );
}

function pendingRead() {
  let resolve!: (value: Character) => void;
  let reject!: (reason: CharacterReadError) => void;
  const promise = new Promise<Character>((success, failure) => {
    resolve = success;
    reject = failure;
  });
  return { promise, resolve, reject };
}

describe("AsyncCharacterSheet", () => {
  let sheet: ReturnType<typeof openSheet>;
  let first: ReturnType<typeof pendingRead>;
  let second: ReturnType<typeof pendingRead>;
  let attempts: number;
  let i18n: ReturnType<typeof createSheetI18n>;
  const retry = () => sheet.get<HTMLButtonElement>("button:not([lang])");
  const language = (code: string) =>
    sheet.get('button[lang="' + code + '"]').trigger("click");
  const waitFor = (selector: string) => vi.waitFor(() => sheet.get(selector));

  beforeEach(() => {
    first = pendingRead();
    second = pendingRead();
    attempts = 0;
    i18n = createSheetI18n("de");
    sheet = openSheet(
      () => (++attempts === 1 ? first.promise : second.promise),
      i18n,
    );
  });
  afterEach(() => sheet.unmount());

  describe("given a pending request", () => {
    it("shows loading without invented values", () => {
      expect(sheet.get('[role="status"]').text()).toBe(
        "Spielstand wird geladen …",
      );
      expect(sheet.text()).not.toMatch(/Stufe|Unbekannt|\d/);
    });

    describe("when switching to English", () => {
      beforeEach(async () => {
        await language("en");
      });
      it("translates the loading message", () => {
        expect(sheet.get('[role="status"]').text()).toBe("Loading character …");
      });
    });
  });

  describe("given a loaded character", () => {
    beforeEach(async () => {
      vi.useFakeTimers({ toFake: ["Date"] });
      first.resolve(mira);
      await waitFor("h1");
    });
    afterEach(() => vi.useRealTimers());

    describe("when the tab becomes visible after a minute", () => {
      beforeEach(async () => {
        vi.advanceTimersByTime(60000);
        document.dispatchEvent(new Event("visibilitychange"));
        await waitFor('[role="status"]');
      });
      it("marks the ongoing refresh without hiding the sheet", () => {
        expect(sheet.get('[role="status"]').text()).toBe(
          "Spielstand wird aktualisiert …",
        );
        expect(sheet.text()).toContain("31 / 42");
      });
    });

    describe("when reconnecting within a minute", () => {
      beforeEach(() => {
        vi.advanceTimersByTime(59000);
        window.dispatchEvent(new Event("online"));
      });
      it("keeps the fresh sheet without a request", () => {
        expect(attempts).toBe(1);
        expect(sheet.text()).toContain("31 / 42");
      });
    });

    describe("when reconnecting after a minute", () => {
      beforeEach(async () => {
        vi.advanceTimersByTime(60000);
        window.dispatchEvent(new Event("online"));
        await waitFor('[role="status"]');
      });
      it("keeps the last values visible during the refresh", () => {
        expect(sheet.text()).toContain("31 / 42");
      });
      describe.each([
        [
          "unavailable",
          "Aktualisierung fehlgeschlagen. Du siehst den zuletzt geladenen Stand.",
          true,
        ],
        ["missing", "Figur nicht gefunden.", false],
      ] as const)("given the response %s", (reason, message, visible) => {
        beforeEach(async () => {
          second.reject(new CharacterReadError(reason));
          await waitFor('[role="alert"]');
        });
        it("retains values only on technical failures", () => {
          expect(sheet.get('[role="alert"]').text()).toBe(message);
          expect(sheet.text().includes("31 / 42")).toBe(visible);
          expect(retry().text()).toBe("Erneut versuchen");
        });
      });
      describe("when a missing character is followed by a network error", () => {
        beforeEach(async () => {
          second.reject(new CharacterReadError("missing"));
          await waitFor('[role="alert"]');
          second = pendingRead();
          await retry().trigger("click");
          second.reject(new CharacterReadError("unavailable"));
          await waitFor('[role="alert"]');
        });
        it("does not restore the missing character", () => {
          expect(sheet.find("h1").exists()).toBe(false);
          expect(sheet.get('[role="alert"]').text()).toBe(
            "Spielstand konnte nicht geladen werden.",
          );
        });
      });
      describe("when the refresh succeeds", () => {
        beforeEach(async () => {
          second.resolve({ ...mira, currentHitPoints: 17 });
          await vi.waitFor(() => expect(sheet.text()).toContain("17 / 42"));
        });
        it("replaces the previously displayed values", () => {
          expect(sheet.text()).not.toContain("31 / 42");
        });
      });
    });
  });

  describe("when changing language after loading", () => {
    beforeEach(async () => {
      first.resolve(mira);
      await waitFor("h1");
      await language("en");
    });
    it("keeps the name, level and hit points", () => {
      expect(sheet.text()).toContain("Level 5");
      expect(sheet.text()).toContain("Mira Thalwind");
      expect(sheet.text()).toContain("31 / 42");
    });

    describe("when returning to German", () => {
      beforeEach(async () => {
        await language("de");
      });
      it("restores the German level label", () => {
        expect(sheet.text()).toContain("Stufe 5");
      });
    });
  });

  describe.each([
    ["missing", "Figur nicht gefunden.", "Character not found."],
    [
      "unavailable",
      "Spielstand konnte nicht geladen werden.",
      "Could not load the character.",
    ],
  ] as const)("given a %s error", (reason, german, english) => {
    beforeEach(async () => {
      first.reject(new CharacterReadError(reason));
      await waitFor('[role="alert"]');
    });
    it("offers a retry without invented values or technical details", () => {
      expect(sheet.get('[role="alert"]').text()).toBe(german);
      expect(sheet.text()).not.toMatch(
        /missing|unavailable|Stufe|Unbekannt|\d/,
      );
      expect(retry().text()).toBe("Erneut versuchen");
    });

    describe("when switching to English", () => {
      beforeEach(async () => {
        await language("en");
      });
      it("translates the message and retry action", () => {
        expect(sheet.get('[role="alert"]').text()).toBe(english);
        expect(retry().text()).toBe("Try again");
      });
    });
  });

  describe("given a long retry label", () => {
    const label = "Den zuletzt gespeicherten Spielstand erneut laden";
    beforeEach(async () => {
      i18n.global.mergeLocaleMessage("de", { retry: label });
      first.reject(new CharacterReadError("unavailable"));
      await waitFor('[role="alert"]');
    });
    it("shows the full label", () => {
      expect(retry().text()).toBe(label);
    });

    describe("when changing language and switching back", () => {
      beforeEach(async () => {
        await language("en");
        await language("de");
      });
      it("preserves the full retry label", () => {
        expect(retry().text()).toBe(label);
      });
    });
  });

  describe("when retrying after an unavailable source", () => {
    beforeEach(async () => {
      first.reject(new CharacterReadError("unavailable"));
      await waitFor('[role="alert"]');
      await retry().trigger("click");
    });

    describe("when pressing retry again during the request", () => {
      beforeEach(async () => {
        await retry().trigger("click");
      });
      it("disables retry and prevents parallel requests", () => {
        expect(retry().element.disabled).toBe(true);
        expect(attempts).toBe(2);
      });
    });

    describe("when the next request succeeds", () => {
      beforeEach(async () => {
        second.resolve(mira);
        await waitFor("h1");
      });
      it("replaces the error and retry action with the character", () => {
        expect(sheet.get("h1").text()).toBe("Mira Thalwind");
        expect(sheet.text()).not.toContain("Erneut versuchen");
        expect(sheet.find('[role="alert"]').exists()).toBe(false);
      });
    });
  });
});
