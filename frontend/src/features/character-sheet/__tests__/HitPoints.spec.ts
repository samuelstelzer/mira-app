import { mount } from "@vue/test-utils";
import { expect, test } from "vitest";
import HitPoints from "@/features/character-sheet/HitPoints.vue";

test("SB4 · Unbekannte TP zeigen das Maximum ohne Balken und Hinweis", () => {
  const view = mount(HitPoints, { props: { current: null, maximum: 42 } });
  expect(view.text()).toContain("Unbekannt / 42");
  expect(view.find("progress").exists()).toBe(false);
  expect(view.text()).not.toContain("Bloodied");
});

test("SB5 · 0 TP bleiben als Zahl mit leerem Balken sichtbar", () => {
  const view = mount(HitPoints, { props: { current: 0, maximum: 42 } });
  expect(view.text()).toContain("0 / 42");
  expect(view.get("progress").attributes("value")).toBe("0");
  expect(view.text()).not.toContain("Bloodied");
});
