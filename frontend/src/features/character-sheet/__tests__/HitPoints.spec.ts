import { mount, type VueWrapper } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import HitPoints from "../HitPoints.vue";
import { createSheetI18n } from "../i18n";

describe("HitPoints", () => {
  describe.each([
    { language: "de", label: "Trefferpunkte", unknown: "Unbekannt" },
    { language: "en", label: "Hit Points", unknown: "Unknown" },
  ])("given $language", ({ language, label, unknown }) => {
    let view: VueWrapper;
    beforeEach(() => {
      view = mount(HitPoints, {
        props: { current: null, maximum: 42 },
        global: { plugins: [createSheetI18n(language)] },
      });
    });
    afterEach(() => view.unmount());

    describe("given unknown hit points", () => {
      it("shows the maximum without a bar or Bloodied", () => {
        expect(view.text()).toContain(label);
        expect(view.text()).toContain(unknown + " / 42");
        expect(view.find("progress").exists()).toBe(false);
        expect(view.text()).not.toContain("Bloodied");
      });
    });

    describe.each([
      { current: 0, maximum: 42, bloodied: true },
      { current: 21, maximum: 42, bloodied: false },
      { current: 20, maximum: 42, bloodied: true },
      { current: 21, maximum: 43, bloodied: true },
    ])(
      "when hit points change to $current / $maximum",
      ({ current, maximum, bloodied }) => {
        beforeEach(async () => {
          await view.setProps({ current, maximum });
        });

        it("updates the bar, numbers and Bloodied indicator", () => {
          expect(view.text()).toContain(current + " / " + maximum);
          expect(view.get("progress").attributes()).toMatchObject({
            value: String(current),
            max: String(maximum),
            "aria-label": label,
          });
          expect(view.text().includes("Bloodied")).toBe(bloodied);
        });
      },
    );
  });
});
