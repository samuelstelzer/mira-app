import { mount } from "@vue/test-utils";
import { expect, test } from "vitest";
import CharacterSheet from "../CharacterSheet.vue";

test("zeigt den Namen und die Stufe der übergebenen Figur", () => {
  const sheet = mount(CharacterSheet, {
    props: { character: { name: "Mira Thalwind", level: 5 } },
  });

  expect(sheet.get("h1").text()).toBe("Mira Thalwind");
  expect(sheet.text()).toContain("Stufe 5");
});
