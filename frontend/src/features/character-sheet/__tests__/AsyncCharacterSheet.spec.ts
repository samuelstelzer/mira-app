import mira from "../../../../../examples/mondwacht/mira.json";
import { PiniaColada } from "@pinia/colada";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia } from "pinia";
import { expect, test } from "vitest";
import AsyncCharacterSheet from "@/features/character-sheet/AsyncCharacterSheet.vue";
import LanguageSwitch from "@/features/character-sheet/LanguageSwitch.vue";
import { createSheetI18n } from "@/features/character-sheet/i18n";
import {
  CharacterReadError,
  characterSourceKey,
  type CharacterSource,
} from "@/features/character-sheet/characterSource";

function openSheet(
  read: CharacterSource["read"],
  i18n = createSheetI18n("de"),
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

test("07b · Sprachwechsel erhält Namen, Stufe und TP", async () => {
  const sheet = openSheet(async () => mira);
  await flushPromises();
  await sheet.get('button[lang="en"]').trigger("click");
  expect(sheet.text()).toContain("Level 5");
  expect(sheet.text()).toContain("Mira Thalwind");
  expect(sheet.text()).toContain("31 / 42");
  await sheet.get('button[lang="de"]').trigger("click");
  expect(sheet.text()).toContain("Stufe 5");
});

test.each([
  ["loading", "Loading character …"],
  ["missing", "Character not found."],
  ["unavailable", "Could not load the character."],
] as const)(
  "07c · Die Meldung für %s wechselt ins Englische",
  async (state, message) => {
    const sheet = openSheet(async () => {
      if (state === "loading") return new Promise<never>(() => {});
      throw new CharacterReadError(state);
    });
    await flushPromises();
    await sheet.get('button[lang="en"]').trigger("click");
    expect(
      sheet
        .get(state === "loading" ? '[role="status"]' : '[role="alert"]')
        .text(),
    ).toBe(message);
    if (state !== "loading")
      expect(sheet.get("main").get("button").text()).toBe("Try again");
  },
);

test("07e · Eine lange Beschriftung bleibt beim Sprachwechsel vollständig", async () => {
  const i18n = createSheetI18n("de");
  const label = "Den zuletzt gespeicherten Spielstand erneut laden";
  i18n.global.mergeLocaleMessage("de", { retry: label });
  const sheet = openSheet(async () => {
    throw new CharacterReadError("unavailable");
  }, i18n);
  await flushPromises();
  const retry = sheet.get("main").get("button");
  expect(retry.text()).toBe(label);
  await sheet.get('button[lang="en"]').trigger("click");
  expect(retry.text()).toBe("Try again");
  await sheet.get('button[lang="de"]').trigger("click");
  expect(retry.text()).toBe(label);
});

test("04a · zeigt während des Abrufs nur den Ladehinweis", async () => {
  const sheet = openSheet(() => new Promise(() => {}));
  await flushPromises();
  expect(sheet.get('[role="status"]').text()).toBe("Spielstand wird geladen …");
  expect(sheet.text()).not.toMatch(/Stufe|Unbekannt|\d/);
});

test("04b · meldet eine fehlende Figur ohne Werte zu erfinden", async () => {
  const sheet = openSheet(async () => {
    throw new CharacterReadError("missing");
  });
  await flushPromises();
  expect(sheet.get('[role="alert"]').text()).toBe("Figur nicht gefunden.");
  expect(sheet.text()).not.toMatch(/Stufe|Unbekannt|\d/);
});

test("04b · zeigt bei technischen Fehlern weder erfundene Werte noch Interna", async () => {
  const sheet = openSheet(async () => {
    throw new CharacterReadError("unavailable");
  });
  await flushPromises();
  expect(sheet.get('[role="alert"]').text()).toBe(
    "Spielstand konnte nicht geladen werden.",
  );
  expect(sheet.text()).not.toMatch(/unavailable|Stufe|Unbekannt|\d/);
});

test("04c · sperrt weitere Versuche bis zum erfolgreichen zweiten Abruf", async () => {
  let attempts = 0;
  let restore: () => void = () => {
    throw new Error("Zweiter Abruf fehlt");
  };
  const sheet = openSheet(async () => {
    if (++attempts === 1) throw new CharacterReadError("unavailable");
    return new Promise<typeof mira>((resolve) => {
      restore = () => resolve(mira);
    });
  });
  await flushPromises();
  const retry = sheet.get("main").get("button");
  expect(retry.text()).toBe("Erneut versuchen");
  await retry.trigger("click");
  expect(retry.element.disabled).toBe(true);
  await retry.trigger("click");
  expect(attempts).toBe(2);
  restore();
  await flushPromises();
  expect(sheet.get("h1").text()).toBe("Mira Thalwind");
  expect(sheet.text()).not.toContain("Erneut versuchen");
  expect(sheet.find('[role="alert"]').exists()).toBe(false);
});
