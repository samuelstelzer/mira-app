import { expect, test, type Page, type Locator } from "@playwright/test";

export async function checkConsumed(section: Locator, en: boolean) {
  const buttons = section.getByRole("button");
  await expect(buttons).toHaveCount(2);
  await expect(buttons.first()).toHaveAccessibleName("Verbal");
  await expect(buttons.last()).toHaveAccessibleName("Material");
  await expect(buttons).toHaveText(["", ""]);
  await expect(section.getByRole("strong")).toHaveText(
    en ? "Star sand" : "Sternensand",
  );
  await expect(section).toContainText(
    en ? "Minimum value · Unknown" : "Mindestwert · Unbekannt",
  );
  await expect(
    section.locator("p").filter({ has: section.page().locator("svg") }),
  ).toHaveText(en ? "Consumed" : "Wird verbraucht");
}

export async function checkSymbols(page: Page, width: number) {
  await page.setViewportSize({ width, height: 800 });
  const detail = page.getByRole("article");
  const section = detail.getByRole("region", {
    name: /^Komponenten$|^Components$/,
  });
  const hint = section.getByRole("tooltip");
  const voice = section.getByRole("button", { name: "Verbal" });
  const material = section.getByRole("button", { name: "Material" });
  const capture = async (id: string) => {
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    await section.screenshot({ path: test.info().outputPath(id + ".png") });
  };
  for (const theme of ["dark", "light"]) {
    if (theme === "light") await page.getByRole("switch").click();
    for (const language of ["de", "en"]) {
      const en = language === "en";
      const back = detail.getByRole("button", {
        name: en ? "Back to spells" : "Zurück zu den Zaubern",
      });
      const suffix = "-" + width + "-" + theme + "-" + language;
      if (en) await page.getByRole("button", { name: "English" }).click();
      await page
        .getByRole("button", {
          name: en ? /Starlight.*2014/ : /Sternenlicht.*2014/,
        })
        .click();
      await checkConsumed(section, en);
      await capture("sand" + suffix);
      if (!en && theme === "dark") {
        await voice.hover();
        await expect(hint).toHaveText("Verbal");
        await page.keyboard.press("Escape");
        await expect(hint).toHaveCount(0);
        await page.mouse.move(0, 0);
        await voice.focus();
        await page.keyboard.press("Tab");
        await expect(material).toBeFocused();
        await expect(hint).toHaveText("Material");
        await material.press("Escape");
        await expect(hint).toHaveCount(0);
        await voice.tap();
        await expect(hint).toHaveText("Verbal");
        await voice.tap();
        await expect(hint).toHaveCount(0);
        await material.tap();
        await expect(hint).toHaveText("Material");
        await section.getByRole("strong").tap();
        await expect(hint).toHaveCount(0);
      }
      await back.click();
      await page
        .getByRole("button", { name: en ? /Star Path/ : /Sternenpfad/ })
        .click();
      await expect(hint).toHaveCount(0);
      const hand = section.getByRole("button", {
        name: en ? "Somatic" : "Gesten",
      });
      await expect(hand).toBeVisible();
      await expect(voice).toHaveCount(0);
      await expect(material).toBeVisible();
      await expect(section).toContainText(
        en ? "At least 5 GP" : "Mindestens 5 GM",
      );
      await expect(section).toContainText(en ? "Retained" : "Bleibt erhalten");
      await expect(section.locator("p svg")).toHaveCount(0);
      await capture("crystal" + suffix);
      await hand.tap();
      await expect(hint).toHaveText(en ? "Somatic" : "Gesten");
      await capture("meaning" + suffix);
      if (width === 320) {
        const enlarged = await page.addStyleTag({
          content: "html{font-size:150%}",
        });
        await capture("enlarged" + suffix);
        await enlarged.evaluate((el) => {
          el.parentNode?.removeChild(el);
        });
      }
      await back.click();
      if (en) await page.getByRole("button", { name: "Deutsch" }).click();
    }
  }
}
