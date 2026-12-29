import { mount } from "@vue/test-utils";
import { createPinia } from "pinia";
import { PiniaColada } from "@pinia/colada";
import { createI18n } from "vue-i18n";
import { describe, it, expect, vi } from "vitest";
import AsyncAccountProfile from "@/features/auth/AsyncAccountProfile.vue";
import { profileSourceKey } from "@/features/auth/profileSourceKey";
import type { ProfileSource } from "@/features/auth/ports/profileSource";

const saved = {
  displayName: "Sam  Kim",
  player: false,
  dungeonMaster: false,
  version: "one",
  owner: "sam",
};
function open(
  read: ProfileSource["read"],
  overrides: Partial<ProfileSource> = {},
) {
  return mount(AsyncAccountProfile, {
    global: {
      plugins: [
        createPinia(),
        PiniaColada,
        createI18n({ legacy: false, locale: "de" }),
      ],
      provide: {
        [profileSourceKey]: {
          read,
          session: "test",
          reserve: vi.fn(),
          protect: vi.fn(async () => {}),
          save: vi.fn(),
          discard: vi.fn(),
          ...overrides,
        },
      },
    },
  });
}

describe("AsyncAccountProfile", () => {
  it("only repeats a missing operation on request and keeps its identity", async () => {
    const reconcile = vi
      .fn<ProfileSource["reconcile"]>()
      .mockResolvedValueOnce({ kind: "missing", profile: saved })
      .mockResolvedValueOnce({
        kind: "confirmed",
        profile: { ...saved, displayName: "Ana" },
      });
    const save = vi.fn();
    const view = open(
      async () => ({
        ...saved,
        draft: { ...saved, displayName: "Ana", operation: "original" },
      }),
      { reconcile, save },
    );
    await vi.waitFor(() =>
      expect(view.get("button.primary").text()).toBe("Speicherung prüfen"),
    );
    expect(reconcile).not.toHaveBeenCalled();
    await view.get("button.primary").trigger("click");
    await vi.waitFor(() =>
      expect(view.get("button.primary").text()).toBe("Speicherung wiederholen"),
    );
    expect(reconcile).toHaveBeenCalledWith(
      "original",
      false,
      expect.anything(),
    );
    await view.get("button.primary").trigger("click");
    await vi.waitFor(() =>
      expect(view.get('[role="status"]').text()).toContain("bestätigt"),
    );
    expect(reconcile).toHaveBeenCalledWith("original", true, expect.anything());
    expect(save).not.toHaveBeenCalled();
    expect(view.findAll("dd").map((item) => item.text())).toEqual([
      "Ana",
      "Keine Rolle ausgewählt",
    ]);
    view.unmount();
  });
  describe("given a restored draft on an older profile", () => {
    const draft = { ...saved, displayName: "Ana", player: true };
    const current = { ...saved, version: "two", dungeonMaster: true };
    const read = async () => ({ ...current, draft });

    it("keeps the saved pair and discards local work without a write", async () => {
      const discard = vi.fn();
      const save = vi.fn();
      const view = open(read, { discard, save });
      await vi.waitFor(() => expect(view.get("dl").text()).toContain("Ana"));
      const keep = view
        .findAll("button")
        .find((b) => b.text() === "Gespeichertes Profil behalten");
      expect(keep).toBeDefined();
      await keep?.trigger("click");
      expect(discard).toHaveBeenCalledOnce();
      expect(save).not.toHaveBeenCalled();
      expect(view.findAll("dd").map((item) => item.text())).toEqual([
        "Sam  Kim",
        "Spielleitung",
      ]);
      expect(view.find('[role="status"]').exists()).toBe(false);
      view.unmount();
    });

    it("protects the draft against the displayed version and checks each explicit save again", async () => {
      const protect = vi.fn(async () => {});
      const save = vi
        .fn<ProfileSource["save"]>()
        .mockResolvedValueOnce({
          kind: "conflict",
          profile: { ...current, displayName: "Kim", version: "three" },
        })
        .mockResolvedValueOnce({
          kind: "saved",
          profile: { ...draft, displayName: "Anna", version: "four" },
        });
      const view = open(read, { protect, save });
      const revise = async () => {
        await vi.waitFor(() => expect(view.get("dl").text()).toContain("Ana"));
        const button = view
          .findAll("button")
          .find((b) => b.text() === "Entwurf überarbeiten");
        expect(button).toBeDefined();
        await button?.trigger("click");
      };
      await revise();
      expect(protect).toHaveBeenCalledWith({ ...draft, version: "two" });
      expect(save).not.toHaveBeenCalled();
      await view.get("form").trigger("submit");
      await revise();
      expect(save).toHaveBeenCalledOnce();
      expect(save.mock.calls[0]?.[0]).toMatchObject({
        ...draft,
        version: "two",
      });
      await view.get("#profile-name").setValue("Anna");
      await view.get("form").trigger("submit");
      await vi.waitFor(() =>
        expect(view.get('[role="status"]').text()).toContain("gespeichert"),
      );
      expect(save.mock.calls[1]?.[0]).toMatchObject({
        ...draft,
        displayName: "Anna",
        version: "three",
      });
      expect(save.mock.calls[1]?.[0].operation).not.toBe(
        save.mock.calls[0]?.[0].operation,
      );
      view.unmount();
    });
  });
  it("protects and saves role-only changes together with the original name", async () => {
    const protect = vi.fn(async () => {});
    const save = vi.fn().mockResolvedValue({ kind: "invalidRoles" });
    const view = open(async () => ({ ...saved, player: true }), {
      protect,
      save,
    });
    await vi.waitFor(() =>
      expect(view.find("button.primary").exists()).toBe(true),
    );
    await view.get("button.primary").trigger("click");
    await view.get("input[name=dungeonMaster]").setValue(true);
    const both = { ...saved, player: true, dungeonMaster: true };
    expect(protect).toHaveBeenCalledWith(both);
    await view.get("form").trigger("submit");
    await vi.waitFor(() =>
      expect(view.get('[role="alert"]').text()).toContain("Rollen"),
    );
    expect(save.mock.calls[0]?.[0]).toEqual({
      ...both,
      operation: expect.any(String),
    });
    await view.get("#profile-name").setValue("Ana");
    expect(view.get('[role="alert"]').text()).toContain("Rollen");
    await view.get("input[name=player]").setValue(false);
    expect(view.find('[role="alert"]').exists()).toBe(false);
    expect(protect).toHaveBeenLastCalledWith({
      ...both,
      displayName: "Ana",
      player: false,
    });
    view.unmount();
  });
  it("only handles Enter after composition ends", async () => {
    const save = vi.fn().mockResolvedValue({
      kind: "saved",
      profile: { ...saved, displayName: "花" },
    });
    const view = open(
      async () => ({
        ...saved,
        draft: { ...saved, displayName: "花" },
      }),
      { save },
    );
    await vi.waitFor(() => expect(view.find("form").exists()).toBe(true));
    const field = view.get("input");
    expect(field.element.type).toBe("text");
    const composing = new KeyboardEvent("keydown", {
      key: "Enter",
      isComposing: true,
      cancelable: true,
    });
    field.element.dispatchEvent(composing);
    expect(composing.defaultPrevented).toBe(false);
    expect(save).not.toHaveBeenCalled();
    await field.trigger("keydown", { key: "Enter" });
    expect(save).toHaveBeenCalledOnce();
    view.unmount();
  });
  it("retains input when the operation cannot be protected", async () => {
    const save = vi.fn().mockResolvedValue({ kind: "storage" });
    const view = open(
      async () => ({
        ...saved,
        draft: { ...saved, displayName: "Ana" },
      }),
      { save },
    );
    await vi.waitFor(() => expect(view.find("form").exists()).toBe(true));
    await view.get("form").trigger("submit");
    await vi.waitFor(() =>
      expect(view.get('[role="alert"]').text()).toContain("sichern"),
    );
    const field = view.get("input");
    await field.trigger("paste", {
      clipboardData: { getData: () => "A\nB" },
    });
    expect(field.element.value).toBe("Ana");
    expect(view.text()).toContain("sichern");
    expect(view.text()).toContain("eine Zeile");
    await field.setValue("Ana Kim");
    expect(view.find('[role="alert"]').exists()).toBe(false);
    view.unmount();
  });
  it("preserves the original work on a transport error and blocks blind resubmission", async () => {
    const save = vi.fn().mockRejectedValue(Error());
    const discard = vi.fn();
    const protect = vi.fn(async () => {});
    const view = open(
      async () => ({
        ...saved,
        draft: { ...saved, displayName: "Ana" },
      }),
      { protect, save, discard },
    );
    await vi.waitFor(() => expect(view.find("form").exists()).toBe(true));
    await view.get("form").trigger("submit");
    await vi.waitFor(() =>
      expect(view.get('[role="alert"]').text()).toContain("unbestätigt"),
    );
    expect(save).toHaveBeenCalledOnce();
    expect(save.mock.calls[0]?.[0]).toMatchObject({
      displayName: "Ana",
      owner: "sam",
      version: "one",
      operation: expect.any(String),
    });
    expect(discard).not.toHaveBeenCalled();
    expect(view.find("form").exists()).toBe(false);
    expect(view.get("dl").text()).toContain("Ana");
    expect(view.text()).not.toContain("Entwurf überarbeiten");
    expect(view.text()).not.toContain("Gespeichertes Profil behalten");
    view.unmount();
  });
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
