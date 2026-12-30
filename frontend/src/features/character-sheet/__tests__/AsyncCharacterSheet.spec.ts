import { grantExample } from "@/features/character-sheet/__stories__/grantExample";
import { mira } from "@/features/character-sheet/__stories__/mira";
import { nera } from "@/features/character-sheet/__stories__/nera";
import { PiniaColada, useQueryCache } from "@pinia/colada";
import { mount } from "@vue/test-utils";
import { createPinia } from "pinia";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AsyncCharacterSheet from "@/features/character-sheet/AsyncCharacterSheet.vue";
import LanguageSwitch from "@/features/character-sheet/LanguageSwitch.vue";
import { createSheetI18n } from "@/features/character-sheet/i18n";
import {
  CharacterReadError,
  type CharacterData,
  type CharacterSource,
} from "@/features/character-sheet/ports/characterSource";
import { characterSourceKey } from "@/features/character-sheet/characterSourceKey";
import { calculateCharacter } from "@mira/character-mechanics";
vi.mock("@mira/character-mechanics", { spy: true });

function openSheet(
  read: CharacterSource["read"],
  i18n: ReturnType<typeof createSheetI18n>,
) {
  return mount(
    {
      components: { LanguageSwitch, AsyncCharacterSheet },
      data: () => ({ visible: true }),
      template: '<LanguageSwitch/><AsyncCharacterSheet v-if="visible"/>',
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
  let resolve!: (value: CharacterData) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<CharacterData>((success, failure) => {
    resolve = success;
    reject = failure;
  });
  return { promise, resolve, reject };
}

const excessiveSpeed: CharacterData = {
  ...mira,
  input: {
    ...mira.input,
    species: { ...mira.input.species, speedFeet: Number.MAX_SAFE_INTEGER },
  },
};

describe("AsyncCharacterSheet", () => {
  let sheet: ReturnType<typeof openSheet>;
  let first: ReturnType<typeof pendingRead>;
  let second: ReturnType<typeof pendingRead>;
  let attempts: number;
  let request: AbortSignal;
  let i18n: ReturnType<typeof createSheetI18n>;
  const retry = () => sheet.get<HTMLButtonElement>("button:not([lang])");
  const language = (code: string) =>
    sheet.get('button[lang="' + code + '"]').trigger("click");
  const waitFor = (selector: string) => vi.waitFor(() => sheet.get(selector));

  beforeEach(() => {
    first = pendingRead();
    second = pendingRead();
    attempts = 0;
    vi.clearAllMocks();
    i18n = createSheetI18n("de");
    sheet = openSheet((signal) => {
      request = signal;
      return ++attempts === 1 ? first.promise : second.promise;
    }, i18n);
  });
  afterEach(() => sheet.unmount());

  describe("given an unrepresentable walking speed", () => {
    beforeEach(async () => {
      first.resolve(excessiveSpeed);
      await waitFor('[role="alert"]');
    });
    it("offers a retry without displaying a rounded result", () => {
      expect(sheet.find("h1").exists()).toBe(false);
      expect(retry().text()).toBe("Erneut versuchen");
    });
  });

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

  describe("given a character with class spells", () => {
    it("reuses the snapshot and calculation across selection, filtering and return", async () => {
      first.resolve(nera);
      await waitFor("h1");
      await sheet.get("main button").trigger("click");
      await sheet.get('input[type="search"]').setValue(" STERN ");
      await sheet.get('input[type="checkbox"]').setValue(true);
      const selected = sheet.get("li button");
      expect(sheet.findAll("li button")).toHaveLength(1);
      expect(selected.text()).toContain("Sternenlicht");
      await selected.trigger("click");
      await waitFor("article");
      expect(sheet.get("article").text()).toContain("Sternenlicht");
      expect(sheet.get("article").text()).toContain("Hervorrufung");
      expect(sheet.get("article").text()).toContain("Wege durch die Nacht");
      await sheet.get("article button").trigger("click");
      expect(selected.attributes("aria-pressed")).toBe("true");
      await sheet.get("main nav button").trigger("click");
      expect(sheet.get("h1").text()).toBe("Nera");
      expect(attempts).toBe(1);
      expect(calculateCharacter).toHaveBeenCalledTimes(1);
    });
  });
  describe("given a loaded character", () => {
    beforeEach(async () => {
      vi.useFakeTimers({ toFake: ["Date"] });
      first.resolve(mira);
      await waitFor("h1");
    });
    afterEach(() => vi.useRealTimers());

    describe("when the next mount fails", () => {
      beforeEach(async () => {
        await sheet.setData({ visible: false });
        await sheet.setData({ visible: true });
        await waitFor('[role="status"]');
        second.reject(new CharacterReadError("network"));
        await waitFor('[role="alert"]');
        second = pendingRead();
      });
      describe.each([
        [
          "tab return",
          () => document.dispatchEvent(new Event("visibilitychange")),
        ],
        ["reconnection", () => window.dispatchEvent(new Event("online"))],
      ] as const)("given a %s", (_, trigger) => {
        describe("when 59 seconds have passed", () => {
          beforeEach(() => {
            vi.advanceTimersByTime(59000);
            trigger();
          });
          it("keeps the previous sheet without another request", () => {
            expect(attempts).toBe(2);
            expect(sheet.text()).toContain("42");
          });
        });
        describe("when 60 seconds have passed", () => {
          beforeEach(async () => {
            vi.advanceTimersByTime(60000);
            trigger();
            await waitFor('[role="status"]');
            trigger();
          });
          it("starts just one refresh", () => {
            expect(attempts).toBe(3);
            expect(sheet.text()).toContain("42");
          });
        });
      });
      describe("when retrying immediately", () => {
        beforeEach(async () => {
          await retry().trigger("click");
        });
        it("starts a new request", () => expect(attempts).toBe(3));
      });
    });
    it("refreshes on reopening even while the character is fresh", async () => {
      await sheet.setData({ visible: false });
      await sheet.setData({ visible: true });
      await waitFor('[role="status"]');
      expect(attempts).toBe(2);
    });
    it("keeps the fresh sheet on tab return before the minute", () => {
      vi.advanceTimersByTime(59000);
      document.dispatchEvent(new Event("visibilitychange"));
      expect(attempts).toBe(1);
    });
    describe("when the tab becomes visible after a minute", () => {
      beforeEach(async () => {
        vi.advanceTimersByTime(60000);
        document.dispatchEvent(new Event("visibilitychange"));
        await waitFor('[role="status"]');
      });
      it("preserves the last sheet without reporting a canceled refresh as a failure", async () => {
        useQueryCache().cancelQueries();
        expect(request.aborted).toBe(true);
        second.reject(request.reason);
        await vi.waitFor(() =>
          expect(sheet.find('[role="status"]').exists()).toBe(false),
        );
        expect(sheet.find('[role="alert"]').exists()).toBe(false);
        expect(sheet.text()).toContain("42");
      });
      it("marks the ongoing refresh without hiding the sheet", () => {
        expect(sheet.get('[role="status"]').text()).toBe(
          "Spielstand wird aktualisiert …",
        );
        expect(sheet.text()).toContain("42");
      });
    });

    describe("when reconnecting within a minute", () => {
      beforeEach(() => {
        vi.advanceTimersByTime(59000);
        window.dispatchEvent(new Event("online"));
      });
      it("keeps the fresh sheet without a request", () => {
        expect(attempts).toBe(1);
        expect(sheet.text()).toContain("42");
      });
    });

    describe("when reconnecting after a minute", () => {
      beforeEach(async () => {
        vi.advanceTimersByTime(60000);
        window.dispatchEvent(new Event("online"));
        await waitFor('[role="status"]');
      });
      it("keeps the last values visible during the refresh", () => {
        expect(sheet.text()).toContain("42");
      });
      describe.each([
        [
          "unavailable",
          "Aktualisierung fehlgeschlagen. Du siehst den zuletzt geladenen Stand.",
          true,
        ],
        [
          "contract",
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
          expect(sheet.text().includes("42")).toBe(visible);
          expect(retry().text()).toBe("Erneut versuchen");
        });
      });
      describe("when the refreshed walking speed is unrepresentable", () => {
        beforeEach(async () => {
          second.resolve(excessiveSpeed);
          await waitFor('[role="alert"]');
        });
        it("keeps the previous sheet with a warning", () => {
          expect(sheet.get('[role="alert"]').text()).toContain(
            "Aktualisierung fehlgeschlagen",
          );
          expect(sheet.text()).toContain("35 Fuß");
        });
        describe("when retrying with valid data", () => {
          beforeEach(async () => {
            second = pendingRead();
            await retry().trigger("click");
            second.resolve({ ...mira, name: "Mira Westwind" });
            await vi.waitFor(() =>
              expect(sheet.get("h1").text()).toBe("Mira Westwind"),
            );
          });
          it("clears the warning", () => {
            expect(sheet.find('[role="alert"]').exists()).toBe(false);
          });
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
      it("reuses the calculation when only presentation data changes", async () => {
        second.resolve({ ...structuredClone(mira), name: "Mira Westwind" });
        await vi.waitFor(() =>
          expect(sheet.get("h1").text()).toBe("Mira Westwind"),
        );
        expect(attempts).toBe(2);
        expect(calculateCharacter).toHaveBeenCalledTimes(1);
      });
      describe("when the refresh succeeds", () => {
        beforeEach(async () => {
          second.resolve({
            ...mira,
            input: {
              ...mira.input,
              baseAbilities: { ...mira.input.baseAbilities, constitution: 16 },
            },
          });
          await vi.waitFor(() => expect(sheet.text()).toContain("47"));
        });
        it("replaces the previously displayed values", () => {
          expect(sheet.text()).not.toContain("42");
          expect(calculateCharacter).toHaveBeenCalledTimes(2);
        });
      });
    });
  });

  it("reports an overflowing spell attack as invalid character data", async () => {
    const data = structuredClone(grantExample);
    const casting = data.input.casting;
    if (!casting) throw Error();
    first.resolve({
      ...data,
      input: {
        ...data.input,
        casting: {
          ...casting,
          proficiency: {
            ...casting.proficiency,
            progression: [{ levelFrom: 1, value: Number.MAX_SAFE_INTEGER }],
          },
        },
      },
    });
    await waitFor('[role="alert"]');
    expect(sheet.get('[role="alert"]').text()).toBe(
      "Der Charakterbogen enthält ungültige Daten.",
    );
  });

  describe("when changing language after loading", () => {
    beforeEach(async () => {
      first.resolve(mira);
      await waitFor("h1");
      await language("en");
    });
    it("keeps the name, level and hit points", () => {
      expect(attempts).toBe(1);
      expect(calculateCharacter).toHaveBeenCalledTimes(1);
      expect(sheet.text()).toContain("Level 5");
      expect(sheet.text()).toContain("Mira Thalwind");
      expect(sheet.text()).toContain("42");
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
      "integrity",
      "Der Charakterbogen enthält ungültige Daten.",
      "The character sheet contains invalid data.",
    ],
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
