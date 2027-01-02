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
  type CatalogueData,
} from "@/features/catalogue/ports/catalogueSource";

const found: CatalogueData = {
  kind: "matches",
  entries: [
    {
      id: "b",
      category: "spell",
      edition: "2024",
      conceptId: null,
      source: "Salt Atlas",
      de: "Segnen",
      en: "Bless",
      matched: "en",
      exact: true,
    },
  ],
};
function setup(read: CatalogueSource["read"]) {
  const i18n = createI18n({ legacy: false, locale: "de" });
  const wrapper = mount(AsyncCatalogue, {
    props: { searchOnly: true },
    global: {
      plugins: [i18n, createPinia(), PiniaColada],
      provide: { [catalogueSourceKey]: { read } },
    },
  });
  return { wrapper, input: wrapper.get("input"), i18n };
}
describe("AsyncCatalogue", () => {
  it("offers both editions under one name without selecting a default", async () => {
    const { wrapper, input } = setup(async () => ({
      kind: "matches",
      entries: ["2024", "2014"].map((edition) => ({
        id: "ward-" + edition,
        category: "spell",
        conceptId: "ward",
        edition,
        source: "Atlas",
        de: "Mondschutz",
        en: "Moon Ward",
        matched: "en",
        exact: true,
      })),
    }));
    try {
      await input.setValue("Moon Ward");
      await vi.waitFor(() => wrapper.get("li button"));
      expect(wrapper.findAll("li")).toHaveLength(1);
      expect(
        wrapper
          .get("li")
          .text()
          .match(/Mondschutz/g),
      ).toHaveLength(1);
      expect(
        wrapper
          .get("li")
          .text()
          .match(/Moon Ward/g),
      ).toHaveLength(1);
      const buttons = wrapper.findAll("li button[aria-pressed=false]");
      expect(buttons.map((button) => button.text())).toEqual([
        expect.stringContaining("2014"),
        expect.stringContaining("2024"),
      ]);
    } finally {
      wrapper.unmount();
    }
  });
  it("preserves input, retries and keeps the selected identity when changing languages", async () => {
    const read = vi
      .fn<CatalogueSource["read"]>()
      .mockRejectedValueOnce(new CatalogueReadError("network"))
      .mockResolvedValue(found);
    const { wrapper, input, i18n } = setup(read);
    try {
      await input.setValue("  ");
      expect(read).not.toHaveBeenCalled();
      await input.setValue(" bLeSs ");
      await vi.waitFor(() => wrapper.get('[role="alert"]'));
      await wrapper.get(".retry").trigger("click");
      await vi.waitFor(() => wrapper.get("li button"));
      expect(read.mock.calls.map(([target]) => target)).toEqual([
        { query: "bLeSs" },
        { query: "bLeSs" },
      ]);
      expect(wrapper.get("li").text()).toContain("Bless");
      await wrapper.get("li button").trigger("click");
      expect(wrapper.emitted("match")).toEqual([["b", " bLeSs ", undefined]]);
      i18n.global.locale.value = "en";
      await vi.waitFor(() =>
        expect(wrapper.get("[aria-pressed=true]").text()).toContain("Bless"),
      );
      expect(input.element.value).toBe(" bLeSs ");
    } finally {
      wrapper.unmount();
    }
  });
  describe.each(["", "missing", "Bless"])(
    "when replacing a pending query with '%s'",
    (replacement) => {
      it.each(["success", "failure"])(
        "ignores an obsolete %s even if the request cannot be cancelled",
        async (outcome) => {
          let release = () => {};
          const pending = new Promise<CatalogueData>((resolve, reject) => {
            release = () =>
              outcome === "success"
                ? resolve(found)
                : reject(new CatalogueReadError("network"));
          });
          const read = vi
            .fn<CatalogueSource["read"]>()
            .mockReturnValueOnce(pending)
            .mockResolvedValue({ kind: "matches", entries: [] });
          const { wrapper, input } = setup(read);
          try {
            await input.setValue("Bless");
            await vi.waitFor(() => expect(read).toHaveBeenCalledOnce());
            expect(wrapper.get('[role="status"]').text()).toContain(
              "Suche läuft",
            );
            if (replacement === "Bless") await input.setValue("");
            await input.setValue(replacement);
            const status = replacement ? "Keine Treffer" : "Namen eingeben";
            await vi.waitFor(() =>
              expect(wrapper.get('[role="status"]').text()).toContain(status),
            );
            release();
            await pending.catch(() => undefined);
            await input.trigger("focus");
            expect(wrapper.get('[role="status"]').text()).toContain(status);
            expect(wrapper.find("li, [role=alert]").exists()).toBe(false);
          } finally {
            wrapper.unmount();
          }
        },
      );
    },
  );
});
