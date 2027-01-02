import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { createPinia } from "pinia";
import { PiniaColada } from "@pinia/colada";
import { mount } from "@vue/test-utils";
import { mira } from "@/features/character-sheet/__stories__/mira";
import { characterSourceKey } from "@/features/character-sheet/characterSourceKey";
import { createSheetI18n } from "@/features/character-sheet/i18n";
import AsyncCharacterSheet from "@/features/character-sheet/AsyncCharacterSheet.vue";
import type {
  CharacterSource,
  EquipmentDraft,
} from "@/features/character-sheet/ports/characterSource";

describe("equipment on the personal sheet", () => {
  let draft: EquipmentDraft | undefined;
  let source: CharacterSource;
  const items = ["first", "second"].map((id) => ({
    id,
    definitionId: "moon-boots",
    equipped: false,
  }));
  const sheet = {
    ...mira,
    inventory: items.map(({ id }) => ({
      id,
      quantity: 1,
      equipmentBasis: id,
      attuned: false,
    })),
    input: { ...mira.input, items },
  };
  const submit = vi.fn<NonNullable<CharacterSource["equipment"]>["submit"]>();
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
    draft = undefined;
    source = {
      read: async () => sheet,
      equipment: {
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
  it("shows saving while the command is still being sealed", async () => {
    await prepare();
    if (!source.equipment) throw Error();
    source.equipment.store = () => new Promise(() => {});
    await wrapper.get("form").trigger("submit");
    expect(submit).not.toHaveBeenCalled();
    expect(wrapper.get("form").text()).toContain("wird gespeichert");
  });
  const equippedSheet = {
    ...sheet,
    inventory: sheet.inventory.map((row) => ({
      ...row,
      equipmentBasis: "new-" + row.id,
    })),
    input: {
      ...sheet.input,
      items: items.map((item) => ({ ...item, equipped: item.id === "second" })),
    },
  };
  it("marks the freshly read value until the original operation is reconciled", async () => {
    draft = {
      item: "second",
      basis: "second",
      operation: "lost",
      before: 30,
      equipped: true,
    };
    source.read = async () => equippedSheet;
    let acknowledge!: () => void;
    submit.mockReturnValue(
      new Promise((resolve) => {
        acknowledge = () => resolve("saved");
      }),
    );
    wrapper = open();
    await vi.waitFor(() => expect(submit).toHaveBeenCalledOnce());
    expect(wrapper.get("dl").text()).toContain("35 Fuß");
    expect(wrapper.get("dl").text()).toContain("Vorläufig");
    acknowledge();
    await vi.waitFor(() =>
      expect(wrapper.get("dl").text()).not.toContain("Vorläufig"),
    );
  });
  it("sends a new confirmation after another tab reconciles the previous one", async () => {
    if (!source.equipment) throw Error();
    let changed!: () => void;
    source.equipment.observe = (notify) => {
      changed = notify;
      return () => {};
    };
    let late!: () => void;
    submit
      .mockReturnValueOnce(
        new Promise((resolve) => {
          late = () => resolve("saved");
        }),
      )
      .mockReturnValue(new Promise(() => {}));
    await prepare();
    await wrapper.get("form").trigger("submit");
    await vi.waitFor(() => expect(submit).toHaveBeenCalledOnce());
    draft = undefined;
    source.read = async () => equippedSheet;
    changed();
    await vi.waitFor(() => expect(wrapper.find("form").exists()).toBe(false));
    await wrapper.get(".inventory button").trigger("click");
    await wrapper.get("form").trigger("submit");
    await vi.waitFor(() => expect(submit).toHaveBeenCalledTimes(2));
    late();
    await wrapper.vm.$nextTick();
    expect(wrapper.get("dl").text()).toContain("30 Fuß");
    expect(wrapper.get("form").text()).toContain("wird gespeichert");
    expect(submit.mock.calls[1]?.[0]).toMatchObject({
      basis: "new-second",
      equipped: false,
    });
  });
  it("keeps a shield independent while the boots are provisional", async () => {
    const drafts = new Map<string, EquipmentDraft>();
    if (!source.equipment) throw Error();
    source.equipment.load = () => [...drafts.values()];
    source.equipment.store = (slot, _, next) => {
      if (next) drafts.set(slot, next);
      else drafts.delete(slot);
    };
    const items = [
      { id: "first", definitionId: "shield", equipped: false },
      { id: "second", definitionId: "moon-boots", equipped: false },
    ];
    source.read = async () => ({
      ...sheet,
      input: {
        ...sheet.input,
        items,
        itemDefinitions: [
          ...mira.input.itemDefinitions,
          { id: "shield", armorClassBonus: 2 },
        ],
      },
    });
    let rejectBoots!: () => void;
    submit.mockImplementation(
      ({ item }) =>
        new Promise((resolve) => {
          if (item === "second") rejectBoots = () => resolve("invalid");
        }),
    );
    await prepare();
    await wrapper.get("form").trigger("submit");
    await wrapper.get('input[value="first"]').setValue();
    await wrapper.get(".inventory button").trigger("click");
    expect(wrapper.findAll("form")).toHaveLength(2);

    const shield = wrapper
      .findAll("form")
      .find((form) => form.text().includes("first"));
    if (!shield) throw Error();
    await shield.trigger("submit");
    await vi.waitFor(() => expect(submit).toHaveBeenCalledTimes(2));
    expect(drafts.size).toBe(2);
    expect(wrapper.get("dl dd").text()).toContain("15Vorläufig");
    expect(wrapper.get("dl").text()).toContain("35 Fuß");
    rejectBoots();
    await vi.waitFor(() =>
      expect(wrapper.get("dl").text()).toContain("30 Fuß"),
    );
    expect(wrapper.get("dl dd").text()).toContain("15Vorläufig");
  });
  it("explains the conflicting copy and marks only the provisional Armor Class", async () => {
    const items = [
      { id: "first", definitionId: "leather", equipped: true },
      { id: "second", definitionId: "plate", equipped: false },
    ];
    source.read = async () => ({
      ...sheet,
      input: {
        ...sheet.input,
        items,
        itemDefinitions: [
          ...mira.input.itemDefinitions,
          { id: "plate", armorClass: { base: 18, modifiers: [] } },
        ],
      },
    });
    submit.mockReturnValue(new Promise(() => {}));
    await prepare();
    expect(wrapper.get("form").text()).toContain(
      "Lege zuerst Unbenannter Gegenstand · Exemplar first ab",
    );
    expect(wrapper.find("form button[type=submit]").exists()).toBe(false);
    await wrapper.get("form button").trigger("click");
    await wrapper.get('input[value="first"]').setValue();
    await wrapper.get(".inventory button").trigger("click");
    expect(wrapper.get("form").text()).toContain("16 → 13");
    await wrapper.get("form").trigger("submit");
    expect(wrapper.get("dl dd").text()).toContain("13Vorläufig");
    expect(wrapper.get("dl").text()).toContain("30 Fuß");
  });
  it("retains confirmed equipment when the subsequent refresh fails", async () => {
    await prepare();
    submit.mockResolvedValue("saved");
    source.read = async () => {
      throw new TypeError("offline");
    };
    await wrapper.get("form").trigger("submit");
    await vi.waitFor(() =>
      expect(wrapper.text()).toContain("Ausrüstung gespeichert"),
    );
    expect(wrapper.get("dl").text()).toContain("35 Fuß");
    expect(wrapper.get("dl").text()).not.toContain("Vorläufig");
  });
  it("restores the draft when the pending operation could not be sealed", async () => {
    await prepare();
    if (!source.equipment) throw Error();
    source.equipment.store = async () => {
      throw new Error("quota");
    };
    await wrapper.get("form").trigger("submit");
    await vi.waitFor(() => expect(wrapper.text()).toContain("nicht gesichert"));
    expect(wrapper.get("form").text()).not.toContain("Antwort fehlt");
    expect(wrapper.get("dl").text()).toContain("30 Fuß");
    expect(submit).not.toHaveBeenCalled();
  });
  it("rolls back a failed seal even when a refresh waits on the same operation", async () => {
    await prepare();
    const port = source.equipment;
    if (!port) throw Error();
    let fail!: () => void;
    const saving = new Promise<void>((_, reject) => {
      fail = () => reject(Error("quota"));
    });
    port.store = () => saving;
    const load = vi.fn(async () => {
      await saving;
      return [];
    });
    port.load = load;
    await wrapper.get("form").trigger("submit");
    await wrapper.get("button[aria-expanded]").trigger("click");
    const refresh = wrapper
      .findAll("button")
      .find((b) => b.text().includes("Jetzt aktualisieren"));
    if (!refresh) throw Error("Refresh missing");
    await refresh.trigger("click");
    await vi.waitFor(() => expect(load).toHaveBeenCalled());
    fail();
    await vi.waitFor(() => expect(wrapper.text()).toContain("nicht gesichert"));
    expect(wrapper.get("form").text()).not.toContain("Antwort fehlt");
    expect(wrapper.get("dl").text()).toContain("30 Fuß");
    expect(submit).not.toHaveBeenCalled();
  });
  it("prepares a change during refresh but waits before confirming", async () => {
    wrapper = open();
    await vi.waitFor(() => expect(wrapper.findAll("li input")).toHaveLength(2));
    await wrapper.get('input[value="second"]').setValue();
    source.read = () => new Promise(() => {});
    await wrapper.get("button[aria-expanded]").trigger("click");
    const refresh = wrapper
      .findAll("button")
      .find((b) => b.text().includes("Jetzt aktualisieren"));
    if (!refresh) throw Error("Refresh missing");
    await refresh.trigger("click");
    const prepareButton = wrapper.get(".inventory button");
    expect(prepareButton.attributes("disabled")).toBeUndefined();
    await prepareButton.trigger("click");
    expect(
      wrapper.get('form button[type="submit"]').attributes("disabled"),
    ).toBeDefined();
  });
  it("ignores an earlier session's late success", async () => {
    let succeed!: () => void;
    submit.mockReturnValue(
      new Promise((resolve) => {
        succeed = () => resolve("saved");
      }),
    );
    await prepare();
    await wrapper.get("form").trigger("submit");
    await vi.waitFor(() => expect(submit).toHaveBeenCalledOnce());
    await wrapper.setProps({ covered: true });
    succeed();
    expect(wrapper.find("main").exists()).toBe(false);
    expect(draft?.operation).toBeDefined();
    expect(submit.mock.calls[0]?.[1].aborted).toBe(true);
  });
  it("keeps a removed pair unavailable without substituting the remaining pair", async () => {
    draft = { item: "removed", before: 30, equipped: true, basis: "old" };
    wrapper = open();
    await vi.waitFor(() =>
      expect(wrapper.get("form").text()).toContain("nicht mehr verfügbar"),
    );
    expect(wrapper.get("form").text()).toContain("removed");
    expect(wrapper.find('form button[type="submit"]').exists()).toBe(false);
    expect(submit).not.toHaveBeenCalled();
  });
  async function prepare() {
    wrapper = open();
    await vi.waitFor(() => expect(wrapper.findAll("li input")).toHaveLength(2));
    await wrapper.get('input[value="second"]').setValue();
    await wrapper.get(".inventory button").trigger("click");
  }
  it("previews the selected pair and cancels without sending", async () => {
    await prepare();
    expect(wrapper.get("form").text()).toContain("30 Fuß → 35 Fuß");
    expect(wrapper.get("dl").text()).toContain("30 Fuß");
    await wrapper.get('form button[type="button"]').trigger("click");
    expect(wrapper.find("form").exists()).toBe(false);
    expect(draft).toBeUndefined();
    expect(submit).not.toHaveBeenCalled();
  });
  it("marks the provisional effect, blocks dependent edits and restores the confirmed speed on rejection", async () => {
    let rejectChange!: () => void;
    submit.mockReturnValue(
      new Promise((resolve) => {
        rejectChange = () => resolve("invalid");
      }),
    );
    await prepare();
    await wrapper.get("form").trigger("submit");
    expect(wrapper.get("dl").text()).toContain("35 Fuß");
    expect(wrapper.get("dl").text()).toContain("Vorläufig");
    expect(
      wrapper.get("input:checked").element.closest("label")?.textContent,
    ).toContain("Angelegt");
    expect(submit).toHaveBeenCalledWith(
      {
        item: "second",
        basis: "second",
        equipped: true,
        operation: expect.any(String),
      },
      expect.any(AbortSignal),
      "equipment",
    );
    await wrapper.get('input[value="first"]').setValue();
    expect(wrapper.find(".inventory button:not(:disabled)").exists()).toBe(
      false,
    );
    rejectChange();
    await vi.waitFor(() =>
      expect(wrapper.get("form").text()).toContain("abgelehnt"),
    );
    expect(wrapper.get("dl").text()).toContain("30 Fuß");
    expect(draft).toMatchObject({
      item: "second",
      equipped: true,
      rejection: "invalid",
    });
    expect(submit).toHaveBeenCalledTimes(1);
  });
});
