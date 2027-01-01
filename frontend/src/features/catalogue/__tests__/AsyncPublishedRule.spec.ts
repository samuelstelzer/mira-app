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
function setup(
  read: CatalogueSource["read"],
  pinia = createPinia(),
  readingId?: string,
  catalogue = false,
  attachTo?: HTMLElement,
) {
  return mount(AsyncPublishedRule, {
    attachTo,
    props: { id: "ward", readingId, catalogue },
    global: {
      plugins: [
        createI18n({ legacy: false, locale: "de" }),
        pinia,
        PiniaColada,
      ],
      provide: { [catalogueSourceKey]: { read } },
    },
  });
}
describe("AsyncPublishedRule", () => {
  it("distinguishes official German wording from the English original in the same catalogue detail", async () => {
    const read = vi.fn<CatalogueSource["read"]>().mockResolvedValue({
      kind: "rule",
      rule: {
        ...rule,
        description: { de: "Blasses Licht.", en: "A pale light." },
      },
    });
    const wrapper = setup(read, createPinia(), "catalogue", true);
    try {
      await vi.waitFor(() => wrapper.get("article"));
      expect(wrapper.get("article h2").text()).toBe("Offizielle Übersetzung");
      await wrapper.get("button[lang=en]").trigger("click");
      expect(wrapper.get("article h2").text()).toBe("English original");
      expect(wrapper.get("p[lang=en]").text()).toBe("A pale light.");
      expect(wrapper.emitted("variant")).toBeUndefined();
      expect(read).toHaveBeenCalledTimes(1);
    } finally {
      wrapper.unmount();
    }
  });
  it("does not reuse a search grant while checking a catalogue link", async () => {
    const pinia = createPinia();
    const search = setup(async () => ({ kind: "rule", rule }), pinia);
    const read = vi
      .fn<CatalogueSource["read"]>()
      .mockRejectedValue(new CatalogueReadError("unavailable"));
    try {
      await vi.waitFor(() => search.get("article"));
      const link = setup(read, pinia, undefined, true);
      try {
        expect(link.find("article").exists()).toBe(false);
        await vi.waitFor(() =>
          expect(link.get("[role=alert]").text()).toContain("nicht verfügbar"),
        );
        expect(link.find("article").exists()).toBe(false);
        expect(link.get(".back").text()).toContain("Zum Nachschlagewerk");
        expect(read.mock.calls.map(([target]) => target)).toEqual([
          { id: "ward", from: "catalogue" },
        ]);
      } finally {
        link.unmount();
      }
    } finally {
      search.unmount();
    }
  });
  it("remembers a language chosen in a later variant only when resuming the same reading", async () => {
    const pinia = createPinia();
    const read: CatalogueSource["read"] = async (target) => {
      if (typeof target !== "object" || !("id" in target)) throw Error();
      return { kind: "rule", rule: { ...rule, id: target.id } };
    };
    const detail = setup(read, pinia, "first");
    try {
      await vi.waitFor(() => detail.get("article"));
      await detail.setProps({ id: "new" });
      await vi.waitFor(() => detail.get("article"));
      await detail.get("button[lang=en]").trigger("click");
      expect(detail.get("h1").text()).toBe("Moon Ward");
    } finally {
      detail.unmount();
    }
    for (const [visit, expected] of [
      ["first", "Moon Ward"],
      ["second", "Mondschutz"],
    ] as const) {
      const resumed = setup(read, pinia, visit);
      try {
        await vi.waitFor(() => resumed.get("article"));
        expect(resumed.get("h1").text()).toBe(expected);
      } finally {
        resumed.unmount();
      }
    }
  });
  it("names the original catalogue list only when a nested detail has a list to return to", async () => {
    const wrapper = setup(
      async () => ({ kind: "rule", rule }),
      createPinia(),
      "first",
      true,
    );
    try {
      await vi.waitFor(() => wrapper.get("article"));
      await wrapper.setProps({ previousVariant: true });
      expect(wrapper.get(".returns").text()).toContain(
        "Zurück zur vorigen Variante",
      );
      expect(wrapper.findAll(".returns button")).toHaveLength(1);
      await wrapper.setProps({ fromCategory: true });
      const direct = wrapper.get(".returns button + button");
      expect(direct.text()).toBe("Zur Zauberliste");
      await direct.trigger("click");
      expect(wrapper.emitted("results")).toHaveLength(1);
      expect(wrapper.emitted("back")).toBeUndefined();
      await wrapper.setProps({ previousVariant: false });
      expect(wrapper.get(".returns").text()).toContain("Zurück zur Kategorie");
      expect(wrapper.findAll(".returns button")).toHaveLength(1);
    } finally {
      wrapper.unmount();
    }
  });
  it("offers a separate return to results only after following a match to another variant", async () => {
    const wrapper = setup(async () => ({ kind: "rule", rule }));
    try {
      await vi.waitFor(() => wrapper.get("article"));
      await wrapper.setProps({ previousVariant: true });
      expect(wrapper.text()).toContain("Zurück zur vorigen Variante");
      expect(wrapper.text()).not.toContain("Zurück zu den Treffern");
      await wrapper.setProps({ fromSearch: true });
      const results = wrapper
        .findAll("button")
        .find((button) => button.text().includes("Zurück zu den Treffern"));
      expect(results).toBeDefined();
      await results?.trigger("click");
      expect(wrapper.emitted("results")).toHaveLength(1);
      expect(wrapper.emitted("back")).toBeUndefined();
      await wrapper.setProps({ previousVariant: false });
      expect(wrapper.text().match(/Zurück zu den Treffern/g)).toHaveLength(1);
    } finally {
      wrapper.unmount();
    }
  });
  it("recovers a visited variant when Back selects the already failed switch target", async () => {
    const read = vi
      .fn<CatalogueSource["read"]>()
      .mockResolvedValueOnce({ kind: "rule", rule })
      .mockResolvedValueOnce({
        kind: "rule",
        rule: {
          ...rule,
          id: "new",
          edition: "2024",
          de: "Neu",
          related: [
            {
              id: rule.id,
              edition: rule.edition,
              de: rule.de,
              en: rule.en,
              source: null,
            },
          ],
        },
      })
      .mockRejectedValue(new CatalogueReadError("network"));
    const wrapper = setup(read);
    try {
      await vi.waitFor(() =>
        expect(wrapper.get("h1").text()).toBe("Mondschutz"),
      );
      await wrapper.setProps({ id: "new" });
      await vi.waitFor(() => expect(wrapper.get("h1").text()).toBe("Neu"));
      await wrapper.get("nav button").trigger("click");
      await vi.waitFor(() =>
        expect(wrapper.get("[role=alert]").text()).toContain("Wechsel"),
      );
      expect(wrapper.get("h1").text()).toBe("Neu");
      await wrapper.setProps({ id: "ward" });
      expect(wrapper.get("h1").text()).toBe("Mondschutz");
      expect(wrapper.get("[role=alert]").text()).toContain(
        "zuletzt geladene Fassung",
      );
    } finally {
      wrapper.unmount();
    }
  });
  it.each(["network", "unavailable", "integrity", "contract"] as const)(
    "returns to an already read detail on %s only if still permitted",
    async (reason) => {
      const read = vi
        .fn<CatalogueSource["read"]>()
        .mockResolvedValueOnce({ kind: "rule", rule })
        .mockResolvedValueOnce({
          kind: "rule",
          rule: { ...rule, id: "new", edition: "2024", de: "Neu" },
        })
        .mockRejectedValueOnce(new CatalogueReadError(reason));
      const wrapper = setup(read);
      try {
        await vi.waitFor(() =>
          expect(wrapper.get("h1").text()).toBe("Mondschutz"),
        );
        await wrapper.setProps({ id: "new" });
        await vi.waitFor(() => expect(wrapper.get("h1").text()).toBe("Neu"));
        await wrapper.setProps({ id: "ward" });
        await vi.waitFor(() => wrapper.get("[role=alert]"));
        if (reason === "network")
          expect(wrapper.get("h1").text()).toBe("Mondschutz");
        else expect(wrapper.find("article").exists()).toBe(false);
      } finally {
        wrapper.unmount();
      }
    },
  );
  it.each(["network", "integrity", "unavailable"] as const)(
    "directs keyboard focus to the failed catalogue switch on %s",
    async (reason) => {
      const read = vi
        .fn<CatalogueSource["read"]>()
        .mockResolvedValueOnce({
          kind: "rule",
          rule: {
            ...rule,
            related: [
              {
                id: "new",
                edition: "2024",
                de: "Neuer Schutz",
                en: "New Ward",
                source: "Hill Almanac",
              },
            ],
          },
        })
        .mockRejectedValueOnce(new CatalogueReadError(reason));
      const wrapper = setup(read, createPinia(), "first", true, document.body);
      try {
        await vi.waitFor(() => wrapper.get("article"));
        const variant = wrapper.get<HTMLButtonElement>("nav button");
        variant.element.focus();
        await variant.trigger("click");
        await vi.waitFor(() => wrapper.get("[role=alert]"));
        expect(wrapper.get("h1").text()).toBe("Mondschutz");
        expect(wrapper.get("[role=alert]").text()).toContain(
          "Neuer Schutz (2024)",
        );
        expect(wrapper.emitted("variant")).toBeUndefined();
        expect(read.mock.calls.map(([target]) => target)).toEqual([
          { id: "ward", from: "catalogue" },
          { id: "new", from: "catalogue" },
        ]);
        if (reason === "unavailable") {
          expect(wrapper.find("[role=alert] + button").exists()).toBe(false);
          expect(document.activeElement).toBe(
            wrapper.get("[role=alert]").element,
          );
        } else {
          expect(document.activeElement).toBe(
            wrapper.get("[role=alert] + button").element,
          );
        }
      } finally {
        wrapper.unmount();
      }
    },
  );
  it("leaves focus with the reader who moved away while a switch was pending", async () => {
    let fail: () => void = () => {
      throw new Error("Missing request");
    };
    const pending = new Promise<never>((_, reject) => {
      fail = () => reject(new CatalogueReadError("network"));
    });
    const read = vi
      .fn<CatalogueSource["read"]>()
      .mockResolvedValueOnce({
        kind: "rule",
        rule: {
          ...rule,
          related: [
            {
              id: "new",
              edition: "2024",
              de: "Neuer Schutz",
              en: "New Ward",
              source: null,
            },
          ],
        },
      })
      .mockReturnValueOnce(pending);
    const wrapper = setup(read, createPinia(), "first", true, document.body);
    try {
      await vi.waitFor(() => wrapper.get("article"));
      await wrapper.get("nav button").trigger("click");
      await vi.waitFor(() => wrapper.get("nav [role=status]"));
      const back = wrapper.get<HTMLButtonElement>(".back");
      back.element.focus();
      fail();
      await vi.waitFor(() => wrapper.get("[role=alert]"));
      expect(document.activeElement).toBe(back.element);
    } finally {
      wrapper.unmount();
    }
  });
  it("keeps the chosen language and current rule until the selected variant succeeds", async () => {
    const next = { ...rule, id: "new", edition: "2024", en: "New Ward" };
    const read = vi
      .fn<CatalogueSource["read"]>()
      .mockResolvedValueOnce({
        kind: "rule",
        rule: {
          ...rule,
          related: [
            {
              id: "new",
              edition: "2024",
              de: "Neuer Schutz",
              en: "New Ward",
              source: null,
            },
          ],
        },
      })
      .mockRejectedValueOnce(new CatalogueReadError("network"))
      .mockResolvedValue({ kind: "rule", rule: next });
    const wrapper = setup(read);
    try {
      await vi.waitFor(() => wrapper.get("article"));
      await wrapper.get("button[lang=en]").trigger("click");
      expect(wrapper.get("h1").text()).toBe("Moon Ward");
      await wrapper.get("nav button").trigger("click");
      await vi.waitFor(() => wrapper.get("[role=alert]"));
      expect(wrapper.get("h1").text()).toBe("Moon Ward");
      expect(wrapper.emitted("variant")).toBeUndefined();
      await wrapper.get("[role=alert] + button").trigger("click");
      await vi.waitFor(() =>
        expect(wrapper.emitted("variant")).toEqual([["new", 0]]),
      );
      expect(read.mock.calls.map(([target]) => target)).toEqual([
        { id: "ward" },
        { id: "new" },
        { id: "new" },
      ]);
    } finally {
      wrapper.unmount();
    }
  });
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
      expect(wrapper.get("article").text()).toContain("Stars · p. 17");
      expect(wrapper.get("a").attributes("href")).toBe(
        "https://example.org/stars",
      );
      expect(wrapper.get("a").text()).toContain("Maps");
      expect(wrapper.get("a").text()).toContain("external link");
      expect(wrapper.get("article").text()).not.toContain("https://");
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
