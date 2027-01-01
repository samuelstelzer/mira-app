import { expect, type Locator } from "@playwright/test";

export async function checkRows(items: Locator) {
  const layout = await items.evaluateAll((rows) =>
    rows.map((row, i) => {
      const box = row.getBoundingClientRect();
      const previous = rows[i - 1];
      const buttons = row.querySelectorAll("button");
      const button = buttons[0];
      if (!button) throw new Error("Missing catalogue choice");
      const style = getComputedStyle(button);
      const bounds = button.getBoundingClientRect();
      const divider = parseFloat(getComputedStyle(row).borderTopWidth);
      return {
        gap: previous ? box.top - previous.getBoundingClientRect().bottom : 0,
        aligned:
          buttons.length > 1 ||
          (bounds.left === box.left &&
            bounds.right === box.right &&
            bounds.top === box.top + divider &&
            bounds.bottom === box.bottom &&
            (!i || style.borderTopLeftRadius === "0px") &&
            (!i || style.borderTopRightRadius === "0px") &&
            (i === rows.length - 1 || style.borderBottomLeftRadius === "0px") &&
            (i === rows.length - 1 || style.borderBottomRightRadius === "0px")),
      };
    }),
  );
  expect(layout.length).toBeGreaterThan(2);
  for (const row of layout) expect(row).toEqual({ gap: 0, aligned: true });
}

export async function checkReadingFont(
  text: Locator,
  width: number,
  theme: string,
) {
  await expect(text).toHaveCSS("font-family", /^"Source Serif 4"/);
  await expect(text).toHaveCSS("font-size", width <= 560 ? "17px" : "16px");
  await expect(text).toHaveCSS("font-weight", theme === "dark" ? "350" : "400");
  const loaded = await text.evaluate(async () => {
    await document.fonts.ready;
    return Array.from(document.fonts).some(
      (face) =>
        face.family.includes("Source Serif 4") && face.status === "loaded",
    );
  });
  expect(loaded).toBe(true);
}
