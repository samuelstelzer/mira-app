import { expect, test } from "@playwright/test";
for (const [id, de, en] of [
  ["erstaufruf", "Keine Rolle ausgewählt", "No role selected"],
  ["entwurf", "Dein Entwurf", "Your draft"],
  ["konflikt", "inzwischen geändert", "has changed"],
  ["unbestaetigt", "Speicherung unbestätigt", "Save unconfirmed"],
  ["lang", "Spieler und Spielleitung", "Player and Dungeon Master"],
  ["laden", "Dein Profil wird geladen", "Loading your profile"],
  ["lesefehler", "Erneut versuchen", "Try again"],
] as const) {
  test("account profile " + id, async ({ page }, info) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 320, height: 780 });
    await page.goto(
      "/iframe.html?id=konto-kontoprofil--" + id + "&viewMode=story",
    );
    await expect(page.getByRole("main")).toContainText(de);
    if (id === "konflikt") {
      await expect(page.getByRole("alert")).toBeFocused();
      await page.keyboard.press("Tab");
      await expect(
        page.getByRole("button", { name: "Entwurf überarbeiten" }),
      ).toBeFocused();
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(320);
    if (id === "entwurf") {
      await expect(
        page.getByRole("checkbox", { name: "Spieler" }),
      ).toBeChecked();
      await page.getByRole("checkbox", { name: "Spielleitung" }).focus();
      await page.keyboard.press("Space");
      await expect(
        page.getByRole("checkbox", { name: "Spielleitung" }),
      ).toBeChecked();
    }
    await page.screenshot({
      path: info.outputPath(id + "-de.png"),
      fullPage: true,
    });
    await page.getByRole("button", { name: "English" }).click();
    await page.getByRole("switch").click();
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(page.getByRole("main")).toContainText(en);
    await page.screenshot({ path: info.outputPath(id + "-en.png") });
    if (id === "unbestaetigt") {
      await page.getByRole("button", { name: "Check save" }).press("Enter");
      await expect(page.getByRole("alert")).toBeFocused();
      await page.screenshot({ path: info.outputPath("missing-en.png") });
      await page.getByRole("button", { name: "Retry save" }).press("Enter");
      await expect(page.getByRole("status")).toContainText(
        "original save is confirmed",
      );
      await page.screenshot({ path: info.outputPath("confirmed-en.png") });
    }
    if (id === "konflikt") {
      await page.getByRole("button", { name: "Revise draft" }).press("Enter");
      await expect(page.getByRole("textbox")).toBeFocused();
      await expect(page.getByRole("textbox")).toHaveValue("Léa  Kim");
      await expect(
        page.getByRole("checkbox", { name: "Dungeon Master" }),
      ).toBeChecked();
      await page.screenshot({ path: info.outputPath("revise-en.png") });
    }
    if (id === "entwurf") {
      await page.getByRole("button", { name: "Save", exact: true }).click();
      await expect(page.getByRole("definition")).toHaveText([
        "É".repeat(64),
        "Player and Dungeon Master",
      ]);
    }
  });
}
