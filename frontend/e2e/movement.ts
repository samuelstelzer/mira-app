import { expect, test, type Page, type Locator } from "@playwright/test";

async function position(link: Locator) {
  return link.evaluate((el) => {
    el.scrollIntoView({ block: "center" });
    return window.scrollY;
  });
}
async function restored(link: Locator, top: number) {
  await expect(link).toBeFocused();
  await expect(link).toBeInViewport();
  await expect(link).not.toHaveCSS("outline-style", "none");
  expect(await link.evaluate(() => window.scrollY)).toBe(top);
}
export async function movement(
  page: Page,
  path: string,
  active: boolean,
  instance: string,
) {
  const reads: string[] = [];
  page.on("request", (r) => {
    if (r.url().endsWith("/api/character")) reads.push(r.method());
  });
  await page.goto(path);
  const panel = page.locator("main aside");
  for (const width of [320, 1280]) {
    const mobile = width === 320;
    await page.setViewportSize({ width, height: 520 });
    for (const dark of [true, false]) {
      for (const english of [false, true]) {
        const feet = (n: string) => n + (english ? " ft" : " Fuß");
        const total = feet(active ? "35" : "30");
        const speed = page.getByRole("link", {
          name: (english ? "Speed " : "Bewegung ") + total,
        });
        const boots = english ? "Boots" : "Stiefel";
        const source = panel.getByRole("link", { name: new RegExp(boots) });
        const back = panel.getByRole("button", {
          name: english ? "Back" : "Zurück",
        });
        const prefix = [
          width,
          dark ? "dark" : "light",
          english ? "en" : "de",
        ].join("-");
        async function capture(view: string) {
          expect(
            await page.evaluate(() => document.documentElement.scrollWidth),
          ).toBe(width);
          await page.screenshot({
            path: test.info().outputPath(prefix + "-" + view + ".png"),
            fullPage: true,
          });
        }
        await expect(page.getByRole("switch")).toHaveAttribute(
          "aria-checked",
          String(dark),
        );
        await expect(speed).toBeVisible();
        const top = await position(speed);
        if (mobile) await speed.tap();
        else if (english) await speed.press("Enter");
        else {
          // The value link covers its label too. Hit the label's actual coordinates.
          const label = await page
            .getByText("Bewegung", { exact: true })
            .boundingBox();
          if (!label) throw new Error("Missing speed label");
          await page.mouse.click(
            label.x + label.width / 2,
            label.y + label.height / 2,
          );
        }
        await expect(
          panel.getByRole("heading", {
            name: english ? "Walking speed" : "Gehen",
          }),
        ).toBeFocused();
        await expect(panel).toContainText(total);
        await expect(panel).toContainText(
          english ? "Base from species" : "Basis aus der Spezies",
        );
        await expect(panel).toContainText(feet("30"));
        await expect(source).toContainText(feet("+5"));
        await expect(
          panel.getByText(
            english
              ? "Unequipped · not included"
              : "Abgelegt · nicht eingerechnet",
          ),
        ).toHaveCount(active ? 0 : 1);
        await expect(back).toBeVisible();
        if (mobile) await expect(speed).toBeHidden();
        else {
          const left = await speed.boundingBox();
          const right = await panel.boundingBox();
          expect(left && right && left.x + left.width < right.x).toBe(true);
        }
        await capture("movement");
        const sourceTop = await position(source);
        if (mobile) await source.tap();
        else await source.press("Enter");
        await expect(panel.getByRole("heading", { name: boots })).toBeFocused();
        await expect(panel).toContainText(instance);
        await expect(
          panel.getByText(
            active
              ? english
                ? "Equipped"
                : "Angelegt"
              : english
                ? "Unequipped"
                : "Abgelegt",
            { exact: true },
          ),
        ).toBeVisible();
        await capture("source");
        if (mobile && !english) await back.tap();
        else await page.goBack();
        await restored(source, sourceTop);
        if (mobile && !english) await back.tap();
        else await page.goBack();
        await restored(speed, top);
        await capture("return");
        await page
          .getByRole("button", { name: english ? "Deutsch" : "English" })
          .click();
      }
      await page.getByRole("switch").click();
    }
  }
  expect(reads).toEqual(path === "/" ? ["GET"] : []);
}
