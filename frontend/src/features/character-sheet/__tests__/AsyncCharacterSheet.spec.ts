import mira from "../../../../../examples/mondwacht/mira.json";
import { PiniaColada } from "@pinia/colada";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia } from "pinia";
import { expect, test } from "vitest";
import AsyncCharacterSheet from "@/features/character-sheet/AsyncCharacterSheet.vue";
import {
  CharacterReadError,
  characterSourceKey,
  type CharacterSource,
} from "@/features/character-sheet/characterSource";

function openSheet(read: CharacterSource["read"]) {
  return mount(AsyncCharacterSheet, {
    global: {
      plugins: [createPinia(), PiniaColada],
      provide: { [characterSourceKey]: { read } },
    },
  });
}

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
  const retry = sheet.get("button");
  expect(retry.text()).toBe("Erneut versuchen");
  await retry.trigger("click");
  expect(sheet.get("button").element.disabled).toBe(true);
  await retry.trigger("click");
  expect(attempts).toBe(2);
  restore();
  await flushPromises();
  expect(sheet.get("h1").text()).toBe("Mira Thalwind");
  expect(sheet.find("button").exists()).toBe(false);
  expect(sheet.find('[role="alert"]').exists()).toBe(false);
});
