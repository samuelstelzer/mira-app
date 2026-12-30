import { test, expect, type Page } from "@playwright/test";

export async function checkPreview(
  page: Page,
  width: number,
  en: boolean,
  browserHistory: boolean,
) {
  const trigger = page.getByRole("button", {
    name: en ? /Dusk Arrow Ember/ : /Dämmerpfeil Glutfunke/,
  });
  const talent = page.getByRole("listitem").filter({ has: trigger });
  const rank = { name: en ? "Preview rank" : "Vorschaurang" };
  const cost = { name: en ? "Cost option" : "Kostenoption" };
  const slotMissing = en ? "No slot at rank 3" : "Kein Platz für Rang 3";
  const formula = en ? "6d8 + 2" : "6W8 + 2";
  const listRank = talent.getByRole("combobox", rank);
  const listCost = talent.getByRole("combobox", cost);
  await expect(listRank).toHaveValue("1");
  await expect(listCost).toHaveValue("free");
  await listRank.selectOption("3");
  await expect(talent).toContainText(formula);
  await expect(talent).not.toContainText(slotMissing);
  await listCost.selectOption("slot");
  await expect(talent).toContainText(slotMissing);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    width,
  );
  await page.screenshot({
    path: test.info().outputPath("choice-" + width + ".jpg"),
    fullPage: true,
  });

  await trigger.press("Enter");
  const article = page.getByRole("article");
  const source = article.getByRole("combobox", {
    name: en ? "Spell source" : "Zauberquelle",
  });
  const detailRank = article.getByRole("combobox", rank);
  const detailCost = article.getByRole("combobox", cost);
  await expect(detailRank).toHaveValue("3");
  await expect(detailCost).toHaveValue("slot");
  await expect(article).toContainText(formula);
  await expect(article).toContainText(slotMissing);
  for (const label of en
    ? ["Available", "Favorite", "Always prepared"]
    : ["Verfügbar", "Favorit", "Immer vorbereitet"]) {
    await expect(article.getByText(label, { exact: true })).toBeVisible();
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    width,
  );
  await page.screenshot({
    path: test.info().outputPath("preview-" + width + ".jpg"),
    fullPage: true,
  });
  await detailRank.selectOption("2");
  await expect(article).toContainText(en ? "4d8 + 2" : "4W8 + 2");
  await expect(article).not.toContainText(slotMissing);
  await detailRank.selectOption("5");
  await expect(article).toContainText(
    en
      ? "Rank forbidden by this source"
      : "Rang durch die Quelle ausgeschlossen",
  );
  await detailRank.selectOption("3");
  await source.selectOption({
    label: en ? "Class · Pathfinder" : "Klasse · Pfadfinderin",
  });
  await expect(detailRank).toHaveValue("1");
  await expect(detailCost).toHaveCount(0);
  await expect(article).not.toContainText(en ? "free use" : "freie Nutzung");
  await detailRank.selectOption("9");
  await expect(article).toContainText(en ? "18d8 + 2" : "18W8 + 2");
  if (browserHistory) await page.goBack();
  else
    await source.selectOption({
      label: en ? "Feat · Ember" : "Talent · Glutfunke",
    });
  await expect(detailRank).toHaveValue("3");
  await expect(detailCost).toHaveValue("slot");
  await article
    .getByRole("button", {
      name: en ? "Back to spells" : "Zurück zu den Zaubern",
    })
    .click();
  await expect(trigger).toBeFocused();
  await expect(listRank).toHaveValue("3");
  await expect(listCost).toHaveValue("slot");
  await expect(talent).toContainText(formula);
}
