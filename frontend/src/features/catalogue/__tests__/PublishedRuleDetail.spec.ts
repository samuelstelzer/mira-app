import { mount, type VueWrapper } from "@vue/test-utils";
import { createI18n } from "vue-i18n";
import { describe, expect, it } from "vitest";
import PublishedRuleDetail from "@/features/catalogue/PublishedRuleDetail.vue";
import type { PublishedRule } from "@/features/catalogue/publishedRuleViewModel";

function detail(content: Partial<PublishedRule>) {
  const rule: PublishedRule = {
    category: "spell",
    edition: "2024",
    de: "Morgenrot",
    en: "Dawn",
    rank: 1,
    sources: [],
    ...content,
  };
  return mount(PublishedRuleDetail, {
    props: { rule, language: "de" },
    global: { plugins: [createI18n({ legacy: false, locale: "de" })] },
  });
}

function properties(wrapper: VueWrapper) {
  return wrapper
    .findAll("dl div")
    .map((row) => [row.get("dt").text(), row.get("dd").text()]);
}

describe("PublishedRuleDetail", () => {
  it("credits only the reviewed German translation when switching to the original", async () => {
    const wrapper = detail({
      description: { de: "Der Tag beginnt.", en: "The day begins." },
      editorialCredit: "Mira",
    });
    expect(wrapper.get("h2").text()).toBe("Redaktionelle Übersetzung · Mira");
    expect(wrapper.get("p[lang=de]").text()).toBe("Der Tag beginnt.");
    await wrapper.setProps({ language: "en" });
    expect(wrapper.get("h2").text()).toBe("English original");
    expect(wrapper.get("p[lang=en]").text()).toBe("The day begins.");
    expect(wrapper.text()).not.toContain("Mira");
  });

  it("labels the English fallback while keeping the German name and rank", () => {
    const wrapper = detail({ description: { en: "The day begins." } });
    expect(wrapper.get("h1").text()).toBe("Morgenrot");
    expect(wrapper.get("header").text()).toContain("Rang 1");
    expect(wrapper.get("h2").text()).toBe("Original · EN");
    expect(wrapper.get("p[lang=en]").text()).toBe("The day begins.");
  });

  it("distinguishes disputed and restricted requirements from a confirmed absence", () => {
    const wrapper = detail({
      components: {
        verbal: "disputed",
        somatic: "restricted",
        material: { status: "notRequired" },
      },
    });
    expect(properties(wrapper)).toEqual([
      ["Verbal", "Strittig"],
      ["Gesten", "Aus Nutzungsgründen eingeschränkt"],
      ["Material", "Nicht erforderlich"],
    ]);
  });

  it("labels each requirement and keeps details with the material", async () => {
    const wrapper = detail({
      components: {
        verbal: "notRequired",
        somatic: "required",
        material: {
          status: "required",
          name: { de: "Rubinstaub" },
          minimumValue: { goldPieces: 50 },
          consumption: "retained",
        },
        displayWording: { de: "Ein Beutel (50 GM)." },
      },
    });
    expect(wrapper.findAll("dt svg[aria-hidden=true]")).toHaveLength(3);
    const rows = wrapper.findAll("dl > div");
    expect(rows).toHaveLength(3);
    const material = wrapper.get("dl > div:last-child");
    expect(
      material.findAll("dd").map((node) => node.text().replace(/\s/g, " ")),
    ).toEqual(["Rubinstaub", "Mindestens 50 GM · Bleibt erhalten"]);
    await wrapper.setProps({ language: "en" });
    expect(material.get("small").text()).toBe("GP");
    expect(material.text()).toContain("DE · Rubinstaub");
    expect(material.text().replace(/\s/g, " ")).toContain(
      "At least 50 GP · Retained",
    );
    expect(wrapper.get("blockquote").attributes("lang")).toBe("de");
  });
  it("retains the required material and its consumption when the minimum is unknown", () => {
    const wrapper = detail({
      de: "Segnen",
      en: "Bless",
      components: {
        verbal: "required",
        somatic: "notRequired",
        material: {
          status: "required",
          name: { de: "Meersalz", en: "Sea salt" },
          minimumValue: { status: "unknown" },
          consumption: "consumed",
        },
      },
    });
    expect(properties(wrapper)).toContainEqual(["Material", "Meersalz"]);
    const material = wrapper.get("dl > div:last-child");
    expect(material.text()).toContain("Mindestwert unbekannt");
    expect(material.text()).toContain("Wird verbraucht");
  });
});

const notice = {
  rightsHolder: "North Press",
  license: "Atlas licence",
  de: [
    { text: "Bearbeitet. " },
    { text: "Lizenz", url: "https://example.org/de" },
  ],
  en: [{ text: "Adapted." }],
};
const atlas = {
  publication: {
    year: 2018,
    translations: { de: { name: "Atlas" }, en: { name: "Maps" } },
  },
  locations: {
    de: { page: 17, section: "Sterne" },
    en: { page: 22, section: "Stars" },
  },
};
function render(sources: PublishedRule["sources"]) {
  return detail({ sources });
}

describe("citations and notices", () => {
  it.each(["2", undefined])(
    "places the PDF badge after the publication line and before the location (revision %s)",
    (revision) => {
      const url = "https://example.org/atlas.pdf#page=17";
      const view = render([
        {
          publication: {
            ...atlas.publication,
            ...(revision ? { revision } : {}),
          },
          locations: { de: { ...atlas.locations.de, url } },
        },
      ]);
      const link = view.get("li a");
      expect(link.attributes("href")).toBe(url);
      expect(link.text()).toMatch(
        revision
          ? /^Atlas \(2018\)\s*·\s*Revision\s+2.*PDF.*Sterne · S\. 17/
          : /^Atlas \(2018\).*PDF.*Sterne · S\. 17/,
      );
    },
  );
  it("matches the notice to the second of two locations in the same book", async () => {
    const view = render([
      atlas,
      {
        ...atlas,
        locations: { en: { page: 9 } },
        notice: { ...notice, allowCollapse: true },
      },
    ]);
    for (const language of ["de", "en"] as const) {
      await view.setProps({ language });
      const label = "2 · Maps (2018)";
      expect(view.findAll("li")[1]?.text()).toContain(label);
      expect(view.get("summary").text()).toContain(label);
      expect(view.findAll("li")[1]?.text()).toContain("EN · p. 9");
    }
  });
  it("keeps editions and their notices separate in reading order", async () => {
    const view = render([
      { ...atlas, notice: { ...notice, allowCollapse: true } },
      {
        publication: { year: 2019, translations: { en: { name: "Other" } } },
        locations: { en: { page: 9 } },
        notice: { ...notice, rightsHolder: "South Press" },
      },
    ]);
    const rows = view.findAll("li");
    expect(rows).toHaveLength(2);
    expect(rows[0]?.text()).toContain("Sterne · S. 17");
    expect(rows[1]?.text()).toContain("EN · p. 9");
    expect(view.text().indexOf("Other")).toBeLessThan(
      view.text().indexOf("North Press"),
    );
    expect(view.findAll("details")).toHaveLength(1);
    expect(view.get("summary").text()).toContain("North Press");
    expect(view.get("summary").text()).toContain("Atlas licence");
    expect(view.get("details").text()).not.toContain("South Press");
    expect(view.text()).toContain("South Press");
    expect(view.get("details a").attributes("href")).toBe(
      "https://example.org/de",
    );
    await view.setProps({ language: "en" });
    expect(view.text()).toContain("Stars · p. 22");
    expect(view.text()).not.toContain("S. 17");
    expect(view.get("details").text()).toContain("Adapted.");
  });
  it("retains a publication without a location and never activates notice prose", () => {
    const view = render([
      {
        ...atlas,
        locations: {},
        notice: {
          ...notice,
          allowCollapse: false,
          de: [{ text: "Hinweis", url: "javascript:void(0)" }],
        },
      },
    ]);
    expect(view.get("li").text()).toContain("Atlas (2018)");
    expect(view.get("li").text()).toContain("Kein Fundort erfasst");
    expect(view.find("details, a").exists()).toBe(false);
    expect(view.text()).toContain("Hinweis");
  });
  it("keeps a missing citation distinct from a missing location", () => {
    const view = render([]);
    expect(view.text()).toContain("Keine Fundstelle erfasst.");
    expect(view.find("ul, details").exists()).toBe(false);
  });
});
