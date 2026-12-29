import { mount } from "@vue/test-utils";
import { createPinia } from "pinia";
import { PiniaColada } from "@pinia/colada";
import { createI18n } from "vue-i18n";
import { describe, it, expect, vi } from "vitest";
import AsyncAccountProfile from "@/features/auth/AsyncAccountProfile.vue";
import { profileSourceKey } from "@/features/auth/profileSourceKey";
import type { ProfileSource } from "@/features/auth/ports/profileSource";

const saved = { displayName: "Sam  Kim", player: false, dungeonMaster: false };
function open(read: ProfileSource["read"]) {
  return mount(AsyncAccountProfile, {
    global: {
      plugins: [
        createPinia(),
        PiniaColada,
        createI18n({ legacy: false, locale: "de" }),
      ],
      provide: { [profileSourceKey]: { read, session: "test" } },
    },
  });
}

describe("AsyncAccountProfile", () => {
  it("shows only the confirmed profile after retry", async () => {
    const read = vi
      .fn<ProfileSource["read"]>()
      .mockRejectedValueOnce(Error())
      .mockResolvedValueOnce(saved);
    const view = open(read);
    await vi.waitFor(() =>
      expect(view.get('[role="alert"]').text()).toContain("laden"),
    );
    expect(view.find("dl").exists()).toBe(false);
    await view.get('[role="alert"] button').trigger("click");
    await vi.waitFor(() => expect(view.get("dl").text()).toContain("Sam  Kim"));
    expect(view.get("dl").text()).toContain("Keine Rolle ausgewählt");
    expect(view.find("input,textarea,select").exists()).toBe(false);
    view.unmount();
  });
  it.each([
    [true, false, "Spieler"],
    [false, true, "Spielleitung"],
    [true, true, "Spieler und Spielleitung"],
  ] as const)(
    "shows saved selection %s/%s",
    async (player, dungeonMaster, expected) => {
      const view = open(async () => ({ ...saved, player, dungeonMaster }));
      await vi.waitFor(() =>
        expect(view.findAll("dd")[1]?.text()).toBe(expected),
      );
      view.unmount();
    },
  );
  it("cancels the outstanding read on leaving", async () => {
    const read = vi.fn<ProfileSource["read"]>(() => new Promise(() => {}));
    const view = open(read);
    await vi.waitFor(() =>
      expect(view.get('[role="status"]').text()).toContain("geladen"),
    );
    view.unmount();
    expect(read.mock.calls[0]?.[0].aborted).toBe(true);
  });
});
