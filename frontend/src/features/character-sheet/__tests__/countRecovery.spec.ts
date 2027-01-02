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

describe("inventory recovery", () => {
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
  it("offers a single copy without a count field and submits the selected edition", async () => {
    draft = undefined;
    source.read = async () => ({
      ...mira,
      inventory: [],
      itemOptions: ["2014", "2024"].map((edition) => ({
        id: "sword" + edition,
        stackable: false,
        edition,
        origin: "compendium",
        name: { de: "Langschwert" },
        basis: "basis" + edition,
      })),
    });
    submit.mockResolvedValue("invalid");
    wrapper = open();
    await vi.waitFor(() =>
      expect(wrapper.get("summary").text()).toBe("Einzelstück erfassen"),
    );
    const choices = wrapper.findAll("details button");
    expect(choices.map((c) => c.text())).toEqual([
      "Langschwert · Kompendium · 2014",
      "Langschwert · Kompendium · 2024",
    ]);
    await wrapper.get("details button:last-of-type").trigger("click");
    expect(draft).toMatchObject({
      individual: {
        name: { de: "Langschwert" },
        origin: "compendium",
        edition: "2024",
      },
    });
    expect(wrapper.find("form input").exists()).toBe(false);
    expect(wrapper.get("form strong").text()).toContain(
      "Langschwert · Kompendium · 2024",
    );
    expect(submit).not.toHaveBeenCalled();
    await wrapper.get("form").trigger("submit");
    await vi.waitFor(() =>
      expect(wrapper.get("form").text()).toContain("Zugang abgelehnt"),
    );
    expect(submit).toHaveBeenCalledWith(
      expect.objectContaining({
        item: "new",
        amount: 1,
        basis: "basis2024",
        definitionId: "sword2024",
      }),
      expect.anything(),
    );
  });
  it.each(["renamed", "withdrawn"])(
    "keeps the selected individual in a restored draft when %s",
    async (change) => {
      draft = {
        item: "new:original",
        basis: "original",
        before: 0,
        input: "1",
        definitionId: "blade",
        individual: { name: { de: "Langschwert" }, origin: "homebrew" },
      };
      source.read = async () => ({
        ...mira,
        inventory: [],
        itemOptions:
          change === "withdrawn"
            ? []
            : [
                {
                  id: "blade",
                  stackable: false,
                  origin: "homebrew",
                  name: { de: "Klinge" },
                  basis: "later",
                },
              ],
      });
      wrapper = open();
      await vi.waitFor(() =>
        expect(wrapper.get("form strong").text()).toContain(
          "Langschwert · Eigene Regel",
        ),
      );
      const alert = wrapper.get("form [role=alert]");
      if (change === "renamed") {
        expect(alert.text()).toContain("Klinge · Eigene Regel");
        await wrapper.get("form .primary").trigger("click");
        expect(wrapper.get("form strong").text()).toContain(
          "Klinge · Eigene Regel",
        );
        expect(wrapper.text()).not.toContain("Langschwert");
        expect(draft?.basis).toBe("later");
      } else
        expect(alert.text()).toContain("Dieser Zugang ist nicht mehr möglich");
      expect(submit).not.toHaveBeenCalled();
    },
  );
  it.each([true, false])(
    "requires reselection after stackability changes from %s",
    async (wasStack) => {
      draft = {
        item: "new:original",
        basis: "original",
        before: 0,
        input: wasStack ? "5" : "1",
        definitionId: "blade",
        individual: wasStack
          ? undefined
          : { origin: "homebrew", name: { de: "Klinge" } },
      };
      source.read = async () => ({
        ...mira,
        inventory: [],
        itemOptions: [
          {
            id: "blade",
            stackable: !wasStack,
            origin: "homebrew",
            name: { de: "Klinge" },
            basis: "later",
          },
        ],
      });
      wrapper = open();
      await vi.waitFor(() =>
        expect(wrapper.get("form").text()).toContain(
          "Dieser Zugang ist nicht mehr möglich",
        ),
      );
      expect(wrapper.find("form input").exists()).toBe(false);
      expect(wrapper.find("form button[type=submit]").exists()).toBe(false);
      await wrapper.get("form button").trigger("click");
      expect(draft).toBeUndefined();
      expect(submit).not.toHaveBeenCalled();
    },
  );
  it("keeps a second type available while one new stack awaits confirmation", async () => {
    const records = new Map<string, CountDraft>();
    const inventory: Awaited<ReturnType<CharacterSource["read"]>>["inventory"] =
      [];
    const options = ["Rationen", "Pfeile"].map((id) => ({
      id,
      stackable: true,
      origin: "homebrew" as const,
      basis: id + "-basis",
      name: { de: id },
    }));
    source.read = async () => ({
      ...mira,
      inventory: [...inventory],
      itemOptions: options,
    });
    if (!source.counts) throw Error();
    source.counts.load = () => [...records.values()];
    source.counts.store = (key, _, next) => {
      if (next) records.set(key, next);
      else records.delete(key);
    };
    let resolveFirst!: (value: { outcome: "saved"; item: string }) => void;
    const first = new Promise<{ outcome: "saved"; item: string }>((resolve) => {
      resolveFirst = resolve;
    });
    submit
      .mockImplementationOnce(() => first)
      .mockImplementationOnce(async () => {
        inventory.push({
          id: "second",
          name: { de: "Pfeile" },
          quantity: 1,
          basis: "later",
          definitionId: "Pfeile",
        });
        return { outcome: "saved", item: "second" };
      });
    wrapper = open();
    await vi.waitFor(() => wrapper.get("details button"));
    await wrapper.get("details button").trigger("click");
    await wrapper.get("form").trigger("submit");
    await vi.waitFor(() => expect(submit).toHaveBeenCalledTimes(1));
    expect(wrapper.get("details").text()).toContain("Pfeile");
    await wrapper.get("details button:enabled").trigger("click");
    await wrapper.get("form:has(input)").trigger("submit");
    await vi.waitFor(() =>
      expect(wrapper.text()).toContain("Gespeichert · Menge 1"),
    );
    expect(records.size).toBe(1);
    inventory.push({
      id: "first",
      name: { de: "Rationen" },
      quantity: 1,
      basis: "later",
      definitionId: "Rationen",
    });
    resolveFirst({ outcome: "saved", item: "first" });
    await vi.waitFor(() =>
      expect(wrapper.findAll("input[type=radio]")).toHaveLength(2),
    );
    expect(records.size).toBe(0);
    expect(submit).toHaveBeenCalledTimes(2);
  });
  it.each(["offline", "removed", "created"])(
    "reconciles a new stack with the following read %s",
    async (result) => {
      draft = {
        item: "new:allowed",
        definitionId: "ration",
        basis: "allowed",
        input: "5",
        before: 0,
        operation: "confirmed",
      };
      const empty = {
        ...mira,
        inventory: [],
        itemOptions: [
          {
            id: "ration",
            stackable: true,
            origin: "homebrew" as const,
            basis: "allowed",
            name: { de: "Rationen" },
          },
        ],
      };
      source.read = async () => empty;
      submit.mockImplementation(async () => {
        source.read = async () => {
          if (result === "offline") throw new CharacterReadError("network");
          return {
            ...empty,
            inventory:
              result === "removed"
                ? []
                : [
                    {
                      id: "assigned",
                      quantity: 5,
                      definitionId: "ration",
                      basis: "later",
                      name: { de: "Rationen" },
                    },
                  ],
          };
        };
        return { outcome: "saved", item: "assigned" };
      });
      wrapper = open();
      await vi.waitFor(() => {
        if (result === "offline")
          expect(wrapper.text()).toContain("Keine Verbindung");
        if (result === "created")
          expect(wrapper.text()).toContain("Gespeichert · Menge 5");
        if (result === "removed") expect(draft).toBeUndefined();
      });
      expect(wrapper.findAll("input[type=radio]")).toHaveLength(
        result === "created" ? 1 : 0,
      );
      if (result === "offline")
        expect(wrapper.text()).toContain("Zugang bestätigt");
      if (result === "removed")
        expect(wrapper.text()).not.toContain("Gespeichert · Menge 5");
      expect(draft).toBeUndefined();
      expect(submit).toHaveBeenCalledTimes(1);
    },
  );
  it("reconciles an addition as the original increment even with a newer count", async () => {
    draft = {
      item: "a",
      definitionId: "potion",
      basis: "original",
      input: "2",
      before: 3,
      operation: "confirmed",
    };
    source.read = async () => ({
      ...saved,
      inventory: [
        {
          ...saved.inventory[0],
          id: "a",
          quantity: 7,
          basis: "later",
          definitionId: "potion",
        },
      ],
      itemOptions: [
        {
          id: "potion",
          stackable: true,
          origin: "homebrew",
          basis: "allowed",
          name: { de: "Trank" },
        },
      ],
    });
    submit.mockResolvedValue("conflict");
    wrapper = open();
    await vi.waitFor(() => expect(wrapper.text()).toContain("Aktuell 7"));
    expect(submit).toHaveBeenCalledWith(
      {
        item: "a",
        definitionId: "potion",
        basis: "original",
        operation: "confirmed",
        amount: 2,
      },
      expect.any(AbortSignal),
    );
    await wrapper.get("form button").trigger("click");
    expect(wrapper.text()).toContain("Danach 9");
    expect(submit).toHaveBeenCalledTimes(1);
  });
  it("leaves an unconfirmed addition locked when a copy changes type", async () => {
    draft = {
      item: "a",
      definitionId: "potion",
      basis: "original",
      input: "2",
      before: 3,
    };
    source.read = async () => ({
      ...saved,
      itemOptions: [
        {
          id: "potion",
          stackable: true,
          origin: "homebrew",
          basis: "allowed",
          name: { de: "Trank" },
        },
      ],
    });
    wrapper = open();
    await vi.waitFor(() =>
      expect(wrapper.text()).toContain("Dieser Zugang ist nicht mehr möglich"),
    );
    expect(wrapper.find("form button[type=submit]").exists()).toBe(false);
    expect(submit).not.toHaveBeenCalled();
  });
  it("reconciles by operation even when another device set the same value", async () => {
    submit.mockResolvedValue("conflict");
    wrapper = open();
    await vi.waitFor(() => expect(wrapper.text()).toContain("Aktuell 2"));
    expect(submit).toHaveBeenCalledWith(
      { item: "a", basis: "original", operation: "confirmed", total: 2 },
      expect.any(AbortSignal),
    );
    expect(wrapper.get(".inventory").text()).not.toContain("Gespeichert");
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
    await wrapper.get(".inventory > button").trigger("click");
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
