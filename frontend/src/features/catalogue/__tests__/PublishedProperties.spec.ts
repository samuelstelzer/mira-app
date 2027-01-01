import { mount } from "@vue/test-utils";
import { createI18n } from "vue-i18n";
import { describe, it, expect } from "vitest";
import PublishedRuleDetail from "@/features/catalogue/PublishedRuleDetail.vue";
import type { PublishedRule } from "@/features/catalogue/publishedRuleViewModel";
describe("PublishedRuleDetail properties", () => {
  const rule: PublishedRule = {
    category: "equipment",
    de: "Fokus",
    en: "Focus",
    edition: "2024",
    description: { de: "Ein Fokus (2 kg).", en: "One focus (2 kg)." },
    sources: [],
  };
  function show(data: PublishedRule) {
    return mount(PublishedRuleDetail, {
      props: { rule: data, language: "de" },
      global: { plugins: [createI18n({ legacy: false, locale: "de" })] },
    });
  }
  it("preserves permitted wording without inferring any value", () => {
    const view = show(rule);
    expect(view.text()).toContain("Ein Fokus (2 kg).");
    expect(view.text()).not.toContain("Rang");
    expect(view.find("table,select,dl").exists()).toBe(false);
  });
  it("distinguishes gaps and zero without a default form", async () => {
    const view = show({
      ...rule,
      forms: [
        {
          name: { de: "A", en: "A" },
          weightKg: { value: 0 },
          costGoldPieces: { status: "absent" },
        },
        {
          name: { de: "B", en: "B" },
          weightKg: { status: "varies" },
          costGoldPieces: { status: "disputed" },
        },
        {
          name: { de: "C", en: "C" },
          weightKg: { status: "unknown" },
          costGoldPieces: { status: "restricted" },
        },
      ],
    });
    const select = view.get("select");
    expect(select.element.value).toBe("");
    expect(
      view
        .get("table")
        .findAll("td")
        .map((cell) => cell.text().replace(/\s/g, " ")),
    ).toEqual([
      "0 kg",
      "Keine Angabe",
      "Je nach Variante",
      "Strittig",
      "Unbekannt",
      "Nicht freigegeben",
    ]);
    await select.setValue("B");
    expect(view.get("dl").text()).toContain("Strittig");
    await view.setProps({ language: "en" });
    expect(view.get("dl").text()).toContain("Disputed");
    await select.setValue("");
    expect(view.get("table").text()).toContain("Restricted");
  });
});
