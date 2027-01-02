import { PiniaColada, useQueryCache } from "@pinia/colada";
import { mount } from "@vue/test-utils";
import { createPinia } from "pinia";
import { createI18n } from "vue-i18n";
import { describe, it, expect, vi } from "vitest";
import AsyncCatalogue from "@/features/catalogue/AsyncCatalogue.vue";
import { catalogueSourceKey } from "@/features/catalogue/catalogueSourceKey";
import {
  CatalogueReadError,
  type CatalogueSource,
  type CatalogueData,
} from "@/features/catalogue/ports/catalogueSource";

const results: Extract<CatalogueData, { kind: "matches" }> = {
  kind: "matches",
  entries: [
    { category: "spell", id: "s", en: "Fire", de: "Feuer" },
    { category: "equipment", id: "e", en: "Fire rod", de: "Feuerrute" },
    { category: "creature", id: "c", en: "Fire wolf", de: "Feuerwolf" },
  ].map((row) => ({
    ...row,
    category: row.category as "spell" | "equipment" | "creature",
    source: null,
    conceptId: null,
    edition: "2024",
    matched: "en",
    exact: row.id === "s",
  })),
};
const read: CatalogueSource["read"] = async (target) => {
  if (!target)
    return {
      kind: "categories",
      categories: [
        { id: "spell", count: 2 },
        { id: "class", count: 1 },
        { id: "equipment", count: 1 },
      ],
    };
  if (typeof target === "object" && "query" in target) return results;
  return { kind: "entries", entries: [] };
};
function setup(load = read) {
  const wrapper = mount(AsyncCatalogue, {
    attachTo: document.body,
    global: {
      plugins: [
        createI18n({ legacy: false, locale: "de" }),
        createPinia(),
        PiniaColada,
      ],
      provide: { [catalogueSourceKey]: { read: load } },
    },
  });
  return wrapper;
}
describe("Combined category and name lookup", () => {
  it("reports edits and overview reset so the prior detail selection can be discarded", async () => {
    const w = setup();
    const scroll = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    try {
      await w.get("input").setValue(" Fire ");
      await vi.waitFor(() => expect(w.findAll("li")).toHaveLength(3));
      await w.get("select").setValue("equipment");
      expect(w.emitted("edit")?.at(-1)?.slice(0, 2)).toEqual([
        " Fire ",
        "equipment",
      ]);
      await w.get(".back").trigger("click");
      expect(w.emitted("edit")?.at(-1)?.slice(0, 2)).toEqual(["", undefined]);
      expect(scroll).toHaveBeenCalledWith(0, 0);
    } finally {
      scroll.mockRestore();
      w.unmount();
    }
  });
  it("keeps the active filter when only the category changes during a pending search", async () => {
    let finish = () => {};
    const pending = new Promise<CatalogueData>((resolve) => {
      finish = () => resolve(results);
    });
    const w = setup((target, signal) =>
      typeof target === "object" && "query" in target
        ? pending
        : read(target, signal),
    );
    try {
      await vi.waitFor(() => w.get('button[value="spell"]'));
      await w.get("input").setValue("Fire");
      await vi.waitFor(() =>
        expect(w.get("[role=status]").text()).toContain("Suche läuft"),
      );
      await w.get("select").setValue("equipment");
      finish();
      await vi.waitFor(() => expect(w.get("li").text()).toContain("Feuerrute"));
      expect(w.get("select").element.value).toBe("equipment");
      expect(w.findAll("li")).toHaveLength(1);
      expect(w.get("select").text()).toContain("Alle Kategorien (3)");
    } finally {
      w.unmount();
    }
  });
  it("counts the full match set and recovers from an empty category without losing the input", async () => {
    const w = setup();
    try {
      await vi.waitFor(() => w.get('button[value="spell"]'));
      const input = w.get("input");
      input.element.focus();
      await input.setValue(" Fire ");
      await vi.waitFor(() => expect(w.findAll("li")).toHaveLength(3));
      expect(document.activeElement).toBe(input.element);
      expect(w.get("select").text()).toContain("Monster (1)");
      await w.get("select").setValue("equipment");
      expect(w.findAll("li")).toHaveLength(1);
      expect(w.get("li").text()).toContain("Feuerrute");
      expect(w.get("select").text()).toContain("Zauber (1)");
      await w.get("select").setValue("class");
      expect(w.get("[role=status]").text()).toContain("Keine Treffer");
      await w.get(".expand").trigger("click");
      expect(document.activeElement).toBe(w.get(".results").element);
      expect(input.element.value).toBe(" Fire ");
      expect(w.findAll("li")).toHaveLength(3);
      await input.trigger("keydown.esc");
      expect(w.find("select").exists()).toBe(false);
      expect(document.activeElement).toBe(input.element);
    } finally {
      w.unmount();
    }
  });
  it.each(["success", "failure"])(
    "keeps a changed category and its counts after an obsolete %s",
    async (outcome) => {
      let finish = () => {};
      const delayed = new Promise<CatalogueData>((resolve, reject) => {
        finish = () =>
          outcome === "failure"
            ? reject(new CatalogueReadError("network"))
            : resolve({ kind: "matches", entries: [] });
      });
      const w = setup((target, signal) =>
        typeof target === "object" &&
        "query" in target &&
        target.query === "Ice"
          ? delayed
          : read(target, signal),
      );
      try {
        await vi.waitFor(() => w.get('button[value="spell"]'));
        await w.get("input").setValue("Ice");
        await vi.waitFor(() =>
          expect(w.get("[role=status]").text()).toContain("Suche läuft"),
        );
        const request = useQueryCache().getEntries({
          key: ["name-search", "Ice"],
        })[0]?.pending?.refreshCall;
        if (!request) throw new Error("Missing pending lookup");
        await w.get("select").setValue("equipment");
        await w.get("input").setValue("Fire");
        await vi.waitFor(() =>
          expect(w.get("li").text()).toContain("Feuerrute"),
        );
        finish();
        await request.catch(() => undefined);
        await w.get("input").trigger("focus");
        expect(w.find("[role=alert]").exists()).toBe(false);
        expect(w.get("select").element.value).toBe("equipment");
        expect(w.get("select").text()).toContain("Alle Kategorien (3)");
        expect(w.get("select").text()).toContain("Ausrüstung (1)");
        expect(w.findAll("li")).toHaveLength(1);
        expect(w.get("li").text()).toContain("Feuerrute");
      } finally {
        w.unmount();
      }
    },
  );
  it("lets a search succeed when the catalogue fails", async () => {
    const w = setup(async (target, signal) => {
      if (!target) throw new CatalogueReadError("network");
      return read(target, signal);
    });
    try {
      await vi.waitFor(() => w.get("[role=alert]"));
      await w.get("input").setValue("Fire");
      await vi.waitFor(() => expect(w.findAll("li")).toHaveLength(3));
      await w.get("select").setValue("creature");
      await w.get("li button").trigger("click");
      expect(w.emitted("match")).toEqual([["c", "Fire", "creature"]]);
      expect(w.emitted("read")).toBeUndefined();
    } finally {
      w.unmount();
    }
  });
});
