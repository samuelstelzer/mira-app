import { PiniaColada } from "@pinia/colada";
import { mount } from "@vue/test-utils";
import { createPinia } from "pinia";
import { createI18n } from "vue-i18n";
import { describe, it, expect, vi } from "vitest";
import AsyncPublishedRule from "@/features/catalogue/AsyncPublishedRule.vue";
import { catalogueSourceKey } from "@/features/catalogue/catalogueSourceKey";
import {
  CatalogueReadError,
  type CatalogueSource,
} from "@/features/catalogue/ports/catalogueSource";

const rule = {
  id: "ward",
  category: "spell" as const,
  de: "Mondschutz",
  en: "Moon Ward",
  edition: "2014",
  description: { en: "A pale light." },
  sources: [
    {
      publication: {
        year: 2018,
        translations: {
          de: { name: "Atlas", abbreviation: "A" },
          en: { name: "Maps", abbreviation: "M" },
        },
      },
      locations: {
        en: { page: 17, section: "Stars", url: "https://example.org/stars" },
      },
    },
  ],
};
function setup(read: CatalogueSource["read"]) {
  return mount(AsyncPublishedRule, {
    props: { id: "ward" },
    global: {
      plugins: [
        createI18n({ legacy: false, locale: "de" }),
        createPinia(),
        PiniaColada,
      ],
      provide: { [catalogueSourceKey]: { read } },
    },
  });
}
describe("AsyncPublishedRule", () => {
  it("keeps the German name and uses the English citation for an English-only location after retry", async () => {
    const read = vi
      .fn<CatalogueSource["read"]>()
      .mockRejectedValueOnce(new CatalogueReadError("network"))
      .mockResolvedValue({ kind: "rule", rule });
    const wrapper = setup(read);
    try {
      await vi.waitFor(() => wrapper.get("[role=alert]"));
      await wrapper.get("button:not(.back)").trigger("click");
      await vi.waitFor(() => wrapper.get("article"));
      expect(wrapper.get("h1").text()).toBe("Mondschutz");
      expect(wrapper.get("article").text()).toContain("EN · Maps (2018)");
      expect(wrapper.get("article").text()).toContain("Stars · S. 17");
      expect(wrapper.get("a").attributes("href")).toBe(
        "https://example.org/stars",
      );
      expect(wrapper.get("p[lang=en]").text()).toBe("A pale light.");
      expect(read.mock.calls.map(([target]) => target)).toEqual([
        { id: "ward" },
        { id: "ward" },
      ]);
      await wrapper.get(".back").trigger("click");
      expect(wrapper.emitted("back")).toHaveLength(1);
    } finally {
      wrapper.unmount();
    }
  });
  it("refuses a different identity even under the same name", async () => {
    const wrapper = setup(async () => ({
      kind: "rule",
      rule: { ...rule, id: "other" },
    }));
    try {
      await vi.waitFor(() => wrapper.get("[role=alert]"));
      expect(wrapper.text()).toContain("passt nicht");
      expect(wrapper.find("article").exists()).toBe(false);
    } finally {
      wrapper.unmount();
    }
  });
});
