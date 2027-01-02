import { PiniaColada } from "@pinia/colada";
import { mount } from "@vue/test-utils";
import { createPinia } from "pinia";
import { createI18n } from "vue-i18n";
import { describe, it, expect, vi } from "vitest";
import AsyncCatalogue from "@/features/catalogue/AsyncCatalogue.vue";
import { catalogueSourceKey } from "@/features/catalogue/catalogueSourceKey";
import {
  CatalogueReadError,
  type CatalogueSource,
} from "@/features/catalogue/ports/catalogueSource";

describe("AsyncCatalogue", () => {
  it("focuses an empty category and reports the lost choice only after a successful retry", async () => {
    const read = vi
      .fn<CatalogueSource["read"]>()
      .mockRejectedValueOnce(new CatalogueReadError("network"))
      .mockResolvedValue({ kind: "entries", entries: [] });
    const wrapper = mount(AsyncCatalogue, {
      attachTo: document.body,
      props: { category: "spell", choice: { id: "old", top: 150 } },
      global: {
        plugins: [
          createI18n({ legacy: false, locale: "de" }),
          createPinia(),
          PiniaColada,
        ],
        provide: {
          [catalogueSourceKey]: {
            read: (
              target: Parameters<CatalogueSource["read"]>[0],
              signal: AbortSignal,
            ) =>
              target === undefined
                ? Promise.resolve({
                    kind: "categories",
                    categories: [{ id: "spell", count: 2 }],
                  })
                : read(target, signal),
          },
        },
      },
    });
    try {
      await vi.waitFor(() =>
        expect(wrapper.get('[role="alert"]').text()).toContain("Abruf"),
      );
      await wrapper.get(".retry").trigger("click");
      await vi.waitFor(() =>
        expect(wrapper.get('[role="alert"]').text()).toContain(
          "nicht mehr verfügbar",
        ),
      );
      expect(document.activeElement).toBe(wrapper.get("[role=region]").element);
      expect(wrapper.find("[aria-pressed=true]").exists()).toBe(false);
    } finally {
      wrapper.unmount();
    }
  });
  it("retries the same failed category and keeps the selected identity when names change", async () => {
    const i18n = createI18n({ legacy: false, locale: "de" });
    const spell = {
      category: "spell",
      edition: "2024",
      conceptId: null,
      source: null,
    } as const;
    const read = vi
      .fn<CatalogueSource["read"]>()
      .mockRejectedValueOnce(new CatalogueReadError("network"))
      .mockResolvedValue({
        kind: "entries",
        entries: [
          { ...spell, id: "b", de: "Segnen", en: "Bless" },
          { ...spell, id: "c", de: null, en: "Cloud" },
        ],
      });
    const wrapper = mount(AsyncCatalogue, {
      props: { category: "spell" },
      global: {
        plugins: [i18n, createPinia(), PiniaColada],
        provide: {
          [catalogueSourceKey]: {
            read: (
              target: Parameters<CatalogueSource["read"]>[0],
              signal: AbortSignal,
            ) =>
              target === undefined
                ? Promise.resolve({
                    kind: "categories",
                    categories: [{ id: "spell", count: 2 }],
                  })
                : read(target, signal),
          },
        },
      },
    });
    try {
      expect(wrapper.get('[role="status"]').text()).toContain("geladen");
      await vi.waitFor(() => wrapper.get('[role="alert"]'));
      await wrapper.get(".retry").trigger("click");
      await vi.waitFor(() => wrapper.get("li"));
      expect(read.mock.calls.map(([target]) => target)).toEqual([
        "spell",
        "spell",
      ]);
      expect(wrapper.get("li").text()).toContain("EN");
      await wrapper.get("li:last-child button").trigger("click");
      i18n.global.locale.value = "en";
      await vi.waitFor(() =>
        expect(wrapper.get("[aria-pressed=true]").text()).toContain("Bless"),
      );
      expect(wrapper.get("li").text()).toContain("Bless");
      const selected = wrapper.get("[aria-pressed=true]");
      expect(selected.attributes("value")).toBe("b");
      await selected.trigger("click");
      expect(wrapper.emitted("read")).toEqual([["b"], ["b"]]);
    } finally {
      wrapper.unmount();
    }
  });
});
