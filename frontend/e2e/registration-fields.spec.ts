import { expect, test, type Locator } from "@playwright/test";

const palette = {
  dark: {
    text: "rgb(250, 241, 222)",
    shade: "rgba(11, 23, 40, 0.96)",
    border: "color(srgb 0.623529 0.566275 0.447843)",
    accent: "rgb(101, 210, 190)",
    error: "rgb(255, 154, 148)",
  },
  light: {
    text: "rgb(48, 39, 25)",
    shade: "rgba(248, 237, 207, 0.98)",
    border: "color(srgb 0.536863 0.460392 0.328627)",
    accent: "rgb(40, 102, 77)",
    error: "rgb(144, 44, 40)",
  },
};

async function expectFocus(field: Locator, accent: string) {
  await expect(field).toBeFocused();
  await expect(field).toHaveCSS("outline", "3px solid " + accent);
  await expect(field).toHaveCSS("outline-offset", "3px");
}

async function expectField(
  field: Locator,
  theme: keyof typeof palette,
  errorBorder: boolean,
) {
  const colors = palette[theme];
  await expect(field).toHaveCSS("color", colors.text);
  await expect(field).toHaveCSS("background-color", colors.shade);
  await expect(field).toHaveCSS(
    "border",
    "1px solid " + (errorBorder ? colors.error : colors.border),
  );
  await expect(field).toHaveCSS("border-radius", "8px");
  await expect(field).toHaveCSS("padding", "9.6px 16px");
  await expect(field).toHaveCSS("font-size", "16px");
  await expect(field).toHaveCSS("line-height", "24px");
  expect(
    await field.evaluate((el) => el.getBoundingClientRect().height),
  ).toBeGreaterThanOrEqual(44);
}

for (const story of [
  "email-fokus",
  "email-fehler",
  "email-versand",
  "konto-fokus",
  "konto-fehler",
  "konto-speichern",
] as const) {
  const email = story.startsWith("email");
  const invalid = story.endsWith("fehler");
  const busy = story === "email-versand" || story === "konto-speichern";
  for (const width of [320, 1280]) {
    test(`${story} at ${width}px`, async ({ page }, info) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.setViewportSize({ width, height: 900 });
      await page.goto(
        `/iframe.html?id=konto-anmeldung--${story}&viewMode=story`,
      );
      const first = page.locator(
        email ? "input[name=email]" : "input[name=displayName]",
      );
      const password = page.locator("input[name=password]");
      await expect(page.getByRole("heading")).toHaveText("Registrieren");
      await expect(first).toHaveAttribute(
        "autocomplete",
        email ? "email" : "nickname",
      );
      if (!email)
        await expect(password).toHaveAttribute("autocomplete", "new-password");
      const alerts = page.getByRole("alert");
      if (invalid) await expect(alerts).toHaveCount(email ? 1 : 2);
      if (!busy) await expect(first).toBeFocused();
      const fields = email ? [first] : [first, password];
      for (const field of fields) {
        if (busy) await expect(field).toBeDisabled();
        else await expect(field).toBeEnabled();
        await expect(field).toHaveAttribute("aria-invalid", String(invalid));
        if (invalid) await expect(field).toHaveAccessibleDescription(/.+/);
      }

      const draft = email
        ? "Sam.with.a.long.name+weekly-table@example.test"
        : "Éloïse Weiß ".repeat(5);
      if (!invalid && !busy) await first.fill(draft);
      const mode = page.getByRole("switch");
      for (const language of ["de", "en"] as const) {
        if (language === "en")
          await page.getByRole("button", { name: "English" }).tap();
        const label = email
          ? { de: "E-Mail-Adresse", en: "Email address" }
          : { de: "Anzeigename", en: "Display name" };
        await expect(first).toHaveAccessibleName(label[language]);
        if (!email)
          await expect(password).toHaveAccessibleName(
            language === "de" ? "Passwort" : "Password",
          );
        for (const theme of ["dark", "light"] as const) {
          if ((await mode.isChecked()) !== (theme === "dark")) await mode.tap();
          const colors = palette[theme];
          for (const field of fields)
            await expectField(field, theme, invalid && !email);
          if (invalid) {
            for (const alert of await alerts.all())
              await expect(alert).toHaveCSS("color", colors.error);
          }
          if (!busy) {
            await mode.press("Tab");
            await expectFocus(first, colors.accent);
            if (!invalid) {
              await first.press("Tab");
              if (email)
                await expect(page.locator("button[type=submit]")).toBeFocused();
              else await expectFocus(password, colors.accent);
              await expect(first).toHaveValue(draft);
              await first.tap();
              await expectFocus(first, colors.accent);
            }
          }
          expect(
            await page.evaluate(() => document.documentElement.scrollWidth),
          ).toBe(width);
          await page.screenshot({
            path: info.outputPath(`${story}-${language}-${theme}-${width}.png`),
            fullPage: true,
          });
        }
      }
    });
  }
}
