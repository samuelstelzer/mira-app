import { mount } from "@vue/test-utils";
import { PiniaColada } from "@pinia/colada";
import { createPinia } from "pinia";
import { describe, it, expect, vi } from "vitest";
import { restoreDamage } from "@/features/character-sheet/application/restoreDamage";
import { mira } from "@/features/character-sheet/__stories__/mira";
import AsyncCharacterSheet from "@/features/character-sheet/AsyncCharacterSheet.vue";
import { characterSourceKey } from "@/features/character-sheet/characterSourceKey";
import { createSheetI18n } from "@/features/character-sheet/i18n";
import type { DamageSource } from "@/features/character-sheet/ports/characterSource";

describe("restoreDamage", () => {
  it.each([
    "null",
    "{}",
    '{"amount":5,"basis":{}}',
    '{"amount":"8","basis":{"temporary":-1}}',
    '{"amount":"8","basis":{"current":"12"}}',
  ])("rejects malformed record %#", (raw) => {
    expect(() => restoreDamage(raw)).toThrow();
  });
  it("preserves input needing correction and distinguishes missing from zero", () => {
    const draft = { amount: "-1", basis: { current: 0 } };
    expect(restoreDamage(JSON.stringify(draft))).toEqual(draft);
  });
});

function mountSheet(damage: DamageSource) {
  return mount(AsyncCharacterSheet, {
    global: {
      plugins: [createPinia(), PiniaColada, createSheetI18n("de")],
      provide: {
        [characterSourceKey]: {
          damage,
          async read() {
            return mira;
          },
        },
      },
    },
  });
}
describe("protected damage input", () => {
  it("discards a delayed load after covering the sheet", async () => {
    let restore!: (value: string) => void;
    const pending = new Promise<string>((resolve) => {
      restore = resolve;
    });
    const load = vi
      .fn()
      .mockReturnValueOnce(pending)
      .mockResolvedValue(undefined);
    const sheet = mountSheet({ reserve: vi.fn(), load, save: vi.fn() });
    try {
      await vi.waitFor(() => expect(load).toHaveBeenCalledTimes(1));
      await sheet.setProps({ covered: true });
      await sheet.setProps({ covered: false });
      await vi.waitFor(() => expect(load).toHaveBeenCalledTimes(2));
      restore('{"amount":"8","basis":{"current":35}}');
      await pending;
      expect(sheet.find("[data-damage] input").exists()).toBe(false);
      expect(sheet.get("[data-damage] button").text()).toBe("Schaden prüfen");
    } finally {
      sheet.unmount();
    }
  });
  it("offers a deliberate discard when decryption fails", async () => {
    const save = vi.fn();
    const sheet = mountSheet({
      reserve: vi.fn(),
      load: vi.fn().mockRejectedValue(Error()),
      save,
    });
    try {
      await vi.waitFor(() =>
        expect(sheet.get("[role=alert]").text()).toContain("Entwurf"),
      );
      expect(save).not.toHaveBeenCalled();
      await sheet.get("[data-damage] button").trigger("click");
      expect(save).toHaveBeenCalledWith(undefined);
    } finally {
      sheet.unmount();
    }
  });
});
