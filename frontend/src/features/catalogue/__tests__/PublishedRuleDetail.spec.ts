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
    expect(properties(wrapper)).toEqual(
      expect.arrayContaining([
        ["Material", "Meersalz"],
        ["Mindestwert", "Unbekannt"],
        ["Verbrauch", "Wird verbraucht"],
      ]),
    );
  });
});
