import { mount } from "@vue/test-utils";
import { expect, test } from "vitest";
import HitPoints from "../HitPoints.vue";
import { createSheetI18n } from "../i18n";

function openPoints(current: number | null, maximum: number, language = "de") {
  return mount(HitPoints, {
    props: { current, maximum },
    global: { plugins: [createSheetI18n(language)] },
  });
}

test("07c · Englische TP-Beschriftung unterscheidet unbekannt und leer", async () => {
  const view = openPoints(null, 42, "en");
  expect(view.text()).toContain("Unknown / 42");
  expect(view.text()).toContain("Hit Points");
  expect(view.find("progress").exists()).toBe(false);
  await view.setProps({ current: 0 });
  expect(view.text()).toContain("0 / 42");
  expect(view.text()).toContain("Bloodied");
  expect(view.get("progress").attributes("aria-label")).toBe("Hit Points");
});

test("SB4 · Unbekannte TP zeigen das Maximum ohne Balken und Hinweis", () => {
  const view = openPoints(null, 42);
  expect(view.text()).toContain("Unbekannt / 42");
  expect(view.find("progress").exists()).toBe(false);
  expect(view.text()).not.toContain("Bloodied");
});

test("SB5 · 0 TP bleiben als Zahl mit leerem Balken und Bloodied sichtbar", () => {
  const view = openPoints(0, 42);
  expect(view.text()).toContain("0 / 42");
  expect(view.get("progress").attributes("value")).toBe("0");
  expect(view.text()).toContain("Bloodied");
});

test.each([
  { current: 21, maximum: 42, bloodied: false },
  { current: 20, maximum: 42, bloodied: true },
  { current: 21, maximum: 43, bloodied: true },
])(
  "SB10–SB12 · Bloodied bei $current / $maximum",
  ({ current, maximum, bloodied }) => {
    const view = openPoints(current, maximum);
    expect(view.text().includes("Bloodied")).toBe(bloodied);
  },
);
