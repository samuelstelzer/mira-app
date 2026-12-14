import { mount } from "@vue/test-utils";
import { expect, test } from "vitest";
import PlayFrame from "@/app/PlayFrame.vue";

test("06 · aktiver Modus und unveränderter Inhalt", async () => {
  const view = mount(PlayFrame, {
    props: { initialLight: true },
    slots: { default: "Mira Thalwind · 31 / 42" },
  });
  const control = view.get('[role="switch"]');
  expect(control.text()).toContain("Pergament");
  expect(control.attributes("aria-checked")).toBe("true");
  await control.trigger("click");
  expect(control.attributes("aria-checked")).toBe("false");
  expect(view.text()).toContain("Mira Thalwind · 31 / 42");
  await control.trigger("click");
  expect(control.attributes("aria-checked")).toBe("true");
});
