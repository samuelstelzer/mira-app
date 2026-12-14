import { mount } from "@vue/test-utils";
import { expect, test } from "vitest";
import HitPoints from "@/features/character-sheet/HitPoints.vue";
import { createSheetI18n } from "@/features/character-sheet/i18n";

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
  expect(view.text()).not.toContain("Bloodied");
  expect(view.get("progress").attributes("aria-label")).toBe("Hit Points");
});

test("SB4 · Unbekannte TP zeigen das Maximum ohne Balken und Hinweis", () => {
  const view = openPoints(null, 42);
  expect(view.text()).toContain("Unbekannt / 42");
  expect(view.find("progress").exists()).toBe(false);
  expect(view.text()).not.toContain("Bloodied");
});

test("SB5 · 0 TP bleiben als Zahl mit leerem Balken sichtbar", () => {
  const view = openPoints(0, 42);
  expect(view.text()).toContain("0 / 42");
  expect(view.get("progress").attributes("value")).toBe("0");
  expect(view.text()).not.toContain("Bloodied");
});
