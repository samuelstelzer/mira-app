import { test, expect } from "@playwright/test";
import { checkPresentation } from "./presentation";
test("explains the read-only save state during an interruption", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto(
    "/iframe.html?id=konto-verbindung--unterbrochen&viewMode=story",
  );
  await expect(page.getByRole("status")).toContainText(
    "Keine Änderungen ausstehend",
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await page.screenshot({ path: info.outputPath("offline-de.png") });
  await page.getByRole("button", { name: "English" }).click();
  await page.getByRole("switch").click();
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(page.getByRole("status")).toContainText("No changes pending");
  await page.screenshot({ path: info.outputPath("offline-en.png") });
});
test("warns before signing out and offers retry on a narrow touch screen", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 320, height: 820 });
  await page.goto("/iframe.html?id=konto-anmeldung--angemeldet&viewMode=story");
  await page.getByRole("button", { name: "Diesen Browser abmelden" }).click();
  await expect(page.getByRole("button", { name: "Abbrechen" })).toBeFocused();
  await expect(page.getByRole("alert")).toContainText("bereits gespeichert");
  await page.screenshot({
    path: info.outputPath("warning.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "Trotzdem abmelden" }).click();
  await expect(
    page.getByRole("button", { name: "Abmeldung erneut versuchen" }),
  ).toBeFocused();
  await page.getByRole("switch").click();
  await page.getByRole("button", { name: "English" }).click();
  await expect(
    page.getByRole("button", { name: "Retry sign-out" }),
  ).toBeEnabled();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.screenshot({ path: info.outputPath("locked.png") });
});

for (const [id, de, en] of [
  ["leer", "Noch keine Figur", "No characters yet"],
  ["mehrere", "Mehrere Figuren", "Multiple characters"],
  ["verweigert", "Figur nicht verfügbar", "Character unavailable"],
  ["abgelaufen", "Sitzung beendet", "Session ended"],
] as const) {
  test("account " + id, async ({ page }, info) => {
    await page.setViewportSize({ width: 320, height: 780 });
    await page.goto(
      "/iframe.html?id=konto-einstieg--" + id + "&viewMode=story",
    );
    await expect(page.getByRole("heading", { name: de })).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(320);
    await page.screenshot({ path: info.outputPath(id + "-de.png") });
    await page.getByRole("button", { name: "English" }).click();
    await page.getByRole("switch").click();
    await expect(page.getByRole("heading", { name: en })).toBeVisible();
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.screenshot({ path: info.outputPath(id + "-en.png") });
  });
}

test("Mira Story", async ({ page }) => {
  await page.goto("/iframe.html?id=spielansicht--mira&viewMode=story");
  await expect(page.getByText("Mira Thalwind", { exact: true })).toBeVisible({
    timeout: 15000,
  });
  await expect(page.getByText("Stufe 5", { exact: true })).toBeVisible();
  await expect(page.getByText("42", { exact: true })).toBeVisible();
  await expect(page.getByRole("progressbar")).toHaveCount(0);
});

for (const [id, text] of [
  ["laden", "Spielstand wird geladen …"],
  ["fehlende-figur", "Figur nicht gefunden."],
  ["technischer-fehler", "Spielstand konnte nicht geladen werden."],
  ["neuer-versuch", "Spielstand konnte nicht geladen werden."],
] as const) {
  test(id, async ({ page }) => {
    await page.goto(`/iframe.html?id=spielansicht-abruf--${id}&viewMode=story`);
    await expect(page.getByText(text, { exact: true })).toBeVisible({
      timeout: 15000,
    });
    if (id === "neuer-versuch") {
      await page.getByRole("button", { name: "Erneut versuchen" }).click();
      await expect(page.getByText("42", { exact: true })).toBeVisible();
    }
  });
}

test("retains the last snapshot on failure and refreshes on retry", async ({
  page,
}) => {
  const start = Date.UTC(2026, 11, 20);
  await page.clock.setFixedTime(start);
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(
    "/iframe.html?id=spielansicht-abruf--aktualisierung&viewMode=story",
  );
  const hp = page.getByText("42", { exact: true });
  await expect(hp).toBeVisible();
  await page.clock.setFixedTime(start + 60_000);
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  const warning = page.getByRole("alert");
  await expect(warning).toContainText("Aktualisierung fehlgeschlagen");
  await expect(hp).toBeVisible();
  const retry = page.getByRole("button", { name: "Erneut versuchen" });
  await retry.focus();
  await page.screenshot({
    path: test.info().outputPath("aktualisierung.jpg"),
    fullPage: true,
  });
  await retry.press("Enter");
  await expect(warning).toHaveCount(0);
  await expect(page.getByText("43", { exact: true })).toBeVisible();
});

test("renders the overview without image references", async ({ page }) => {
  await page.goto("/iframe.html?id=spielansicht--ohne-bilder&viewMode=story");
  await expect(page.getByText("Mira Thalwind", { exact: true })).toBeVisible();
  await expect(page.getByRole("img")).toHaveCount(0);
  await expect(page.getByText("35 Fuß")).toBeVisible();
  await expect(page.getByText("42", { exact: true })).toBeVisible();
  await page.screenshot({ path: test.info().outputPath("ohne-bilder.jpg") });
});

test("matches the Mondwacht layout across viewport sizes", async ({ page }) => {
  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    const landscape = page.waitForResponse((response) =>
      response.url().endsWith("/tal.png"),
    );
    await page.goto("/iframe.html?id=spielansicht--mira&viewMode=story");
    await expect(page.getByText("35 Fuß")).toBeVisible();
    expect((await landscape).ok()).toBe(true);
    await expect(page.getByRole("img")).toHaveCount(width === 320 ? 1 : 2);
    await page.getByRole("img").evaluateAll(async (images) => {
      await Promise.all(
        images.map((image) => (image as HTMLImageElement).decode()),
      );
    });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    await page.screenshot({
      path: test.info().outputPath(`mondwacht-${width}.jpg`),
    });
  }
});

test("switches themes without changing character values", async ({ page }) => {
  await page.goto("/iframe.html?id=spielansicht--mira&viewMode=story");
  await expect(page.getByText("42", { exact: true })).toBeVisible();
  const mode = page.getByRole("switch", { name: "Dunkelmodus" });
  await expect(mode).toHaveAttribute("aria-checked", "true");
  const health = page.getByText("42", { exact: true });
  await expect(health).toHaveCSS("color", "rgb(101, 210, 190)");
  await mode.press("Space");
  await expect(mode).toBeFocused();
  await expect(mode).toHaveAttribute("aria-checked", "false");
  await expect(health).toHaveCSS("color", "rgb(40, 102, 77)");
  await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
  await expect(page.locator("body")).toHaveCSS(
    "background-color",
    "rgb(231, 216, 184)",
  );
  await expect(page.getByText("42", { exact: true })).toBeVisible();
  await mode.click();
  await expect(mode).toHaveAttribute("aria-checked", "true");
  await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
  await expect(page.locator("body")).toHaveCSS(
    "background-color",
    "rgb(14, 26, 41)",
  );
  await page.goto("/iframe.html?id=spielansicht--light&viewMode=story");
  await expect(mode).toHaveAttribute("aria-checked", "false");
  await expect(page.getByText("42", { exact: true })).toBeVisible();
  await page.getByRole("img").evaluateAll(async (images) => {
    await Promise.all(
      images.map((image) => (image as HTMLImageElement).decode()),
    );
  });
  await page.screenshot({
    path: test.info().outputPath("light.jpg"),
    fullPage: true,
  });
});

test("shows both theme palettes on a narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/iframe.html?id=design-theme--overview&viewMode=story");
  await expect(page.getByRole("heading", { name: "Mondwacht" })).toBeVisible();
  const accent = page.getByText("--color-accent", { exact: true });
  const sample = () =>
    accent.evaluate((el) => getComputedStyle(el, "::before").backgroundColor);
  await expect(accent).toBeVisible();
  expect(await sample()).toBe("rgb(101, 210, 190)");
  await page.screenshot({
    path: test.info().outputPath("theme-dark.jpg"),
    fullPage: true,
  });
  await page.getByRole("switch").click();
  expect(await sample()).toBe("rgb(40, 102, 77)");
  await page.getByRole("button", { name: "English" }).click();
  await expect(page.getByRole("heading", { name: "Spacing" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.screenshot({
    path: test.info().outputPath("theme-light.jpg"),
    fullPage: true,
    animations: "disabled",
  });
});

for (const motion of ["no-preference", "reduce"] as const) {
  test(`keeps the theme icon in place with motion preference ${motion}`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: motion });
    await page.goto("/iframe.html?id=spielansicht--mira&viewMode=story");
    const mode = page.getByRole("switch", { name: "Dunkelmodus" });
    const icon = mode.locator("svg");
    await expect(icon).toBeVisible();
    const animated = await icon.locator(".sun").evaluate((sun) =>
      getComputedStyle(sun)
        .transitionDuration.split(",")
        .some((time) => parseFloat(time) > 0),
    );
    expect(animated).toBe(motion === "no-preference");
    const position = await icon.boundingBox();
    await mode.click();
    await expect(mode).toHaveAttribute("aria-checked", "false");
    expect(await icon.boundingBox()).toEqual(position);
    await expect(icon.locator(".sun")).toHaveCSS("opacity", "1");
    await expect(icon.locator(".moon")).toHaveCSS("opacity", "0");
    await mode.click();
    await expect(icon.locator(".moon")).toHaveCSS("opacity", "1");
    await expect(icon.locator(".sun")).toHaveCSS("opacity", "0");
  });
}

test("displays the overview across languages, themes and widths", async ({
  page,
}) => {
  await page.goto("/iframe.html?id=spielansicht--mira&viewMode=story");
  await checkPresentation(page);
});
test("shows zero movement and negative initiative", async ({ page }) => {
  await page.goto("/iframe.html?id=spielansicht--slow&viewMode=story");
  await expect(page.getByText("0 Fuß")).toBeVisible();
  await expect(page.locator("dd").filter({ hasText: "−1" }).first()).toHaveText(
    "−1",
  );
});

test("keeps a long retry label visible on a narrow screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(
    "/iframe.html?id=spielansicht-abruf--lange-beschriftung&viewMode=story",
  );
  await expect(
    page.getByRole("button", {
      name: "Den zuletzt gespeicherten Spielstand erneut laden",
    }),
  ).toBeInViewport({ ratio: 1 });
  await page.getByRole("button", { name: "English" }).click();
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
});

for (const [story, label] of [
  ["link", "Anzeigename"],
  ["konto-erstellt", "Anzeigename"],
  ["andere-sitzung", "Anzeigename"],
  ["abschluss-unklar", "Anzeigename"],
  ["link-ungueltig", "Link ungültig"],
  ["link-ausfall", "Prüfung nicht verfügbar"],
] as const) {
  test("preview " + story, async ({ page }, info) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 320, height: 820 });
    await page.goto(
      "/iframe.html?id=konto-anmeldung--" + story + "&viewMode=story",
    );
    await expect(page.getByText(label, { exact: false })).toBeVisible();
    if (
      story === "konto-erstellt" ||
      story === "abschluss-unklar" ||
      story === "andere-sitzung"
    ) {
      await page.getByLabel("Anzeigename").fill("Ana");
      await page.locator("input[name=password]").fill("zephyric");
      await page
        .getByRole("button", { name: "Konto erstellen" })
        .press("Enter");
      await expect(page.getByRole("heading")).toHaveText(
        story === "abschluss-unklar"
          ? "Registrierung unklar"
          : "Konto erstellt",
      );
      if (story === "andere-sitzung")
        await expect(page.getByText(/Melde dich zuerst ab/)).toBeVisible();
      else
        await expect(
          page.getByRole("button", { name: "Zur Anmeldung" }),
        ).toBeFocused();
    }
    if (story === "link") {
      await page.getByLabel("Anzeigename").press("Enter");
      await expect(page.getByRole("alert")).toHaveCount(2);
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(320);
    await page.screenshot({
      path: info.outputPath("mobile.png"),
      fullPage: true,
    });
    await page.getByRole("switch").click();
    await page.getByRole("button", { name: "English" }).click();
    await page.setViewportSize({ width: 1280, height: 900 });
    await expect(
      page.getByRole("button", {
        name:
          story === "andere-sitzung"
            ? "Sign out on this browser"
            : "Back to sign in",
      }),
    ).toBeVisible();
    await page.screenshot({
      path: info.outputPath("desktop.png"),
      fullPage: true,
    });
  });
}
for (const [story, expected] of [
  ["registrierung", "Spam"],
  ["anfrage-unklar", "unklar"],
  ["anfrage-ausfall", "nicht verfügbar"],
] as const) {
  test("registration " + story, async ({ page }, info) => {
    await page.setViewportSize({ width: 320, height: 780 });
    await page.goto(
      "/iframe.html?id=konto-anmeldung--" + story + "&viewMode=story",
    );
    await page.getByRole("button", { name: "Registrieren" }).click();
    const email = page.getByLabel("E-Mail-Adresse");
    await expect(email).toBeFocused();
    await email.fill("Sam.with.a.long.name+weekly-table@example.test");
    await email.press("Enter");
    await expect(page.getByText(expected, { exact: false })).toBeVisible();
    await page.screenshot({
      path: info.outputPath("mobile.png"),
      fullPage: true,
    });
    await page.getByRole("button", { name: "English" }).click();
    await page.getByRole("switch").click();
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(
      page.getByRole("button", { name: "Request again" }),
    ).toBeVisible();
    await page.screenshot({
      path: info.outputPath("desktop.png"),
      fullPage: true,
    });
  });
}
