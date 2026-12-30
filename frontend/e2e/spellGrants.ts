import { test, expect, type Page } from "@playwright/test";

export async function checkSources(
  page: Page,
  width: number,
  en: boolean,
  browserHistory: boolean,
) {
  const arrow = en ? "Dusk Arrow" : "Dämmerpfeil";
  const learned = en ? "Class · Pathfinder" : "Klasse · Pfadfinderin";
  const talent = en ? "Feat · Ember" : "Talent · Glutfunke";
  const inactive = en ? "Feat · Echo" : "Talent · Nachhall";
  const before = await page.evaluate(() => window.history.length);
  const trigger = page.getByRole("button", {
    name: en ? /Dusk Arrow Pathfinder/ : /Dämmerpfeil Pfadfinderin/,
  });
  await trigger.press("Enter");
  const article = page.getByRole("article", { name: arrow });
  const selector = article.getByRole("combobox", {
    name: en ? "Spell source" : "Zauberquelle",
  });
  const selected = selector.locator("option:checked");
  const values = article.getByRole("group", {
    name: en ? "Personal values" : "Eigene Werte",
  });
  await expect(selected).toHaveText(learned);
  await expect(values).toContainText(en ? "Wisdom" : "Weisheit");
  await expect(values).toContainText("+5");
  await expect(values).toContainText(en ? "1 spell slot" : "1 Zauberplatz");
  await expect(article).toContainText(en ? "Not a favorite" : "Kein Favorit");
  await expect(
    article.getByText(
      en ? /An arrow of evening light/ : /Ein Pfeil aus Abendlicht/,
    ),
  ).toHaveCount(1);
  await selector.focus();
  await page.evaluate(() => window.scrollTo(0, 80));
  const top = await page.evaluate(() => window.scrollY);
  expect(top).toBeGreaterThan(0);
  await selector.selectOption({ label: talent });
  await expect(selector).toBeFocused();
  await expect(selected).toHaveText(talent);
  await expect(article).toContainText(
    en ? "Always prepared" : "Immer vorbereitet",
  );
  await expect(values).toContainText("Charisma");
  await expect(values).toContainText("+6");
  await expect(values).not.toContainText("+5");
  await expect(values).toContainText(
    en ? "1 free use per long rest" : "1 freie Nutzung pro langer Rast",
  );
  await expect(
    values.getByText(en ? "Available" : "Verfügbar", { exact: true }),
  ).toBeVisible();
  await expect(
    article.getByText(en ? "Favorite" : "Favorit", { exact: true }),
  ).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    width,
  );
  await page.screenshot({
    path: test.info().outputPath("feat-" + width + ".jpg"),
    fullPage: true,
  });
  if (browserHistory) {
    await expect(page).toHaveURL(
      /\/feat\/00000000-0000-4000-8000-000000000106\/dusk$/,
    );
    expect(await page.evaluate(() => window.history.length)).toBe(before + 2);
  }
  await selector.selectOption({ label: inactive });
  await expect(selected).toHaveText(inactive);
  await expect(values).toContainText(
    en ? "Requires level 7" : "Erfordert Stufe 7",
  );
  await expect(values).toContainText(en ? "Unavailable" : "Nicht verfügbar");
  await expect(
    article.getByText(en ? "Favorite" : "Favorit", { exact: true }),
  ).toBeVisible();
  await page.screenshot({
    path: test.info().outputPath("inactive-" + width + ".jpg"),
    fullPage: true,
  });
  if (browserHistory) {
    await page.goBack();
    await expect(selected).toHaveText(talent);
    await page.goBack();
    await expect(selected).toHaveText(learned);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(top);
    await page.goForward();
    await expect(selected).toHaveText(talent);
    if (width === 1280) {
      await page.goBack();
      await expect(selected).toHaveText(learned);
      const adjacent = page.getByRole("button", { name: /Dusk Arrow Echo/ });
      await adjacent.focus();
      const previousY = await page.evaluate(() => window.scrollY);
      await adjacent.press("Enter");
      await expect(selected).toHaveText(inactive);
      const back = article.getByRole("button", { name: "Back to spells" });
      await expect(back).toBeFocused();
      await expect(back).toBeInViewport();
      const ember = page.getByRole("button", { name: /Dusk Arrow Ember/ });
      await ember.focus();
      const echoY = await page.evaluate(() => window.scrollY);
      await ember.press("Enter");
      await expect(selected).toHaveText(talent);
      await expect(back).toBeFocused();
      await expect(back).toBeInViewport();
      await page.goBack();
      await expect(selected).toHaveText(inactive);
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(echoY);
      await expect(ember).toBeFocused();
      await expect(ember).toBeInViewport();
      await page.goBack();
      await expect(selected).toHaveText(learned);
      await expect
        .poll(() => page.evaluate(() => window.scrollY))
        .toBe(previousY);
      await expect(adjacent).toBeFocused();
      await expect(adjacent).toBeInViewport();
    }
  }
  await article
    .getByRole("button", {
      name: en ? "Back to spells" : "Zurück zu den Zaubern",
    })
    .click();
  await expect(trigger).toBeFocused();
  await page
    .getByRole("button", {
      name: en ? /Dusk Arrow Ember/ : /Dämmerpfeil Glutfunke/,
    })
    .click();
  await expect(selected).toHaveText(talent);
  await expect(values).toContainText("+6");
}
