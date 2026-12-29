import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { createPinia } from "pinia";
import { PiniaColada } from "@pinia/colada";
import { mount } from "@vue/test-utils";
import { mira } from "@/features/character-sheet/__stories__/mira";
import { characterSourceKey } from "@/features/character-sheet/characterSourceKey";
import { createSheetI18n } from "@/features/character-sheet/i18n";
import AsyncCharacterSheet from "@/features/character-sheet/AsyncCharacterSheet.vue";
import {
  CharacterReadError,
  type CharacterSource,
  type CountDraft,
} from "@/features/character-sheet/ports/characterSource";

describe("stack recovery", () => {
  let draft: CountDraft | undefined;
  let source: CharacterSource;
  const saved = {
    ...mira,
    inventory: [{ id: "a", quantity: 2, basis: "later" }],
  };
  const submit = vi.fn<NonNullable<CharacterSource["counts"]>["submit"]>();
  function open() {
    return mount(AsyncCharacterSheet, {
      global: {
        plugins: [createPinia(), PiniaColada, createSheetI18n("de")],
        provide: { [characterSourceKey]: source },
      },
    });
  }
  let wrapper: ReturnType<typeof open>;
  beforeEach(() => {
    submit.mockReset();
    draft = {
      item: "a",
      before: 3,
      basis: "original",
      input: "2",
      operation: "confirmed",
    };
    source = {
      read: async () => saved,
      counts: {
        load: () => (draft ? [draft] : []),
        store: (_, __, next) => {
          draft = next;
        },
        observe: () => () => {},
        submit,
      },
    };
  });
  afterEach(() => wrapper.unmount());
  it("reconciles by operation even when another device set the same value", async () => {
    submit.mockResolvedValue("conflict");
    wrapper = open();
    await vi.waitFor(() => expect(wrapper.text()).toContain("Aktuell 2"));
    expect(submit).toHaveBeenCalledWith(
      { item: "a", basis: "original", operation: "confirmed", total: 2 },
      expect.any(AbortSignal),
    );
    expect(wrapper.text()).not.toContain("Gespeichert");
    expect(draft?.operation).toBeUndefined();
  });
  it("keeps a rejection and its input without a provisional effect even if the following read fails", async () => {
    submit.mockImplementation(async () => {
      source.read = async () => {
        throw new CharacterReadError("network");
      };
      return "invalid";
    });
    source.read = async () => ({
      ...saved,
      inventory: [{ id: "a", quantity: 3, basis: "original" }],
    });
    wrapper = open();
    await vi.waitFor(() =>
      expect(wrapper.text()).toContain("Korrektur abgelehnt"),
    );
    expect(
      wrapper.get<HTMLInputElement>("input[type=text]").element.value,
    ).toBe("2");
    expect(wrapper.text()).not.toContain("Danach");
    expect(draft?.operation).toBeUndefined();
  });
  it("allows preparing a draft during refresh but blocks submission", async () => {
    draft = undefined;
    wrapper = open();
    await vi.waitFor(() => wrapper.get("input[type=radio]"));
    source.read = () => new Promise(() => {});
    await wrapper.get("aside button").trigger("click");
    await wrapper.get("aside .details button").trigger("click");
    await wrapper.get("input[type=radio]").setValue(true);
    await wrapper.get("section > button").trigger("click");
    await wrapper.get("input[type=text]").setValue("4");
    expect(wrapper.text()).toContain("Danach 4");
    expect(
      wrapper.get("button[type=submit]").attributes("disabled"),
    ).toBeDefined();
    expect(submit).not.toHaveBeenCalled();
  });
  it.each([2, 0])(
    "keeps a confirmed total %i if the following read fails",
    async (total) => {
      draft = {
        item: "a",
        before: 3,
        basis: "original",
        input: String(total),
        operation: "confirmed",
      };
      source.read = async () => ({
        ...saved,
        inventory: [{ id: "a", quantity: 3, basis: "original" }],
      });
      submit.mockImplementation(async () => {
        source.read = async () => {
          throw new CharacterReadError("network");
        };
        return "saved";
      });
      wrapper = open();
      await vi.waitFor(() =>
        expect(wrapper.text()).toContain("Keine Verbindung"),
      );
      expect(wrapper.text()).toContain(
        total ? "Gespeichert · Menge 2" : "Stapel entfernt",
      );
      expect(wrapper.get("section.inventory").text()).not.toContain("Menge 3");
      expect(wrapper.findAll("input[type=radio]")).toHaveLength(total ? 1 : 0);
      expect(wrapper.text()).not.toContain("Antwort fehlt");
      expect(draft).toBeUndefined();
    },
  );
  it("does not submit a recovered draft without confirmation", async () => {
    draft = { item: "a", before: 2, basis: "later", input: "7" };
    wrapper = open();
    await vi.waitFor(() => expect(wrapper.text()).toContain("Danach 7"));
    expect(submit).not.toHaveBeenCalled();
  });
});
