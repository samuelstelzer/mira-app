import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import AccountEntry from "@/app/AccountEntry.vue";
import { createSheetI18n } from "@/features/character-sheet/ui";

describe("AccountEntry", () => {
  it("offers the existing draft again after storage becomes available", async () => {
    const draft = { name: "Nera" };
    const entry = mount(AccountEntry, {
      props: { state: "empty", draft, storageError: true },
      global: { plugins: [createSheetI18n("de")] },
    });
    try {
      expect(entry.get('[role="alert"]').text()).toContain("Browserspeicher");
      expect(entry.find("input").exists()).toBe(false);
      await entry.get("button").trigger("click");
      expect(entry.emitted("edit")).toEqual([[draft]]);
    } finally {
      entry.unmount();
    }
  });
  it("explains a blank name without losing scores or submitting anything", async () => {
    const draft = { name: "  ", strength: "13", charisma: "9" };
    const entry = mount(AccountEntry, {
      props: { state: "empty", draft },
      global: { plugins: [createSheetI18n("de")] },
    });
    try {
      const inputs = entry.findAll<HTMLInputElement>(
        'input:not([type="checkbox"])',
      );
      expect(inputs.map((input) => input.element.value)).toEqual([
        "  ",
        "13",
        "",
        "",
        "",
        "",
        "9",
      ]);
      await entry.get("input").trigger("blur");
      expect(entry.get('[role="alert"]').text()).toContain("Namen");
      await entry.get("input").setValue("Nera");
      const named = { ...draft, name: "Nera" };
      expect(entry.emitted("edit")).toEqual([[named]]);
      await entry.setProps({ draft: named });
      expect(entry.find('[role="alert"]').exists()).toBe(false);
      await entry.get("button").trigger("click");
      expect(entry.emitted("discard")).toHaveLength(1);
      await entry.setProps({ state: "expired" });
      expect(entry.find("input").exists()).toBe(false);
    } finally {
      entry.unmount();
    }
  });
  it("offers manual entry only for an empty account", async () => {
    const entry = mount(AccountEntry, {
      props: { state: "empty" },
      global: { plugins: [createSheetI18n("de")] },
    });
    try {
      await entry.get("button").trigger("click");
      expect(entry.emitted("edit")).toEqual([[{}]]);
      for (const state of ["multiple", "denied", "expired"] as const) {
        await entry.setProps({ state });
        expect(entry.text()).not.toContain("Figur erfassen");
      }
    } finally {
      entry.unmount();
    }
  });
});
