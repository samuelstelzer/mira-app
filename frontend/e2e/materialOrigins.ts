import { expect, type Locator } from "@playwright/test";

export async function checkMaterialOrigins(detail: Locator, en: boolean) {
  const sources = detail.getByRole("region", {
    name: en ? "Material evidence" : "Materialbelege",
  });
  await expect(sources).toContainText(
    en
      ? "The English original governs"
      : "Maßgeblich ist das englische Original",
  );
  const original = sources.getByRole("region", {
    name: en ? "Published wording" : "Veröffentlichter Wortlaut",
  });
  await expect(original).toContainText("Trails at Night (2017)");
  await expect(original).toContainText("EN · Revision 1");
  await expect(original).toContainText(
    en ? "Celestial Lights · p. 23" : "Celestial Lights · S. 23",
  );
  await expect(original).toContainText("The sand fades as the light goes out.");
  await expect(original).toContainText(
    en ? "Published translation" : "Veröffentlichte Übersetzung",
  );
  await expect(original).toContainText("Wege durch die Nacht (2017)");
  await expect(original).toContainText("DE · Revision 2");
  await expect(original).toContainText(
    en ? "Himmelslichter · p. 17" : "Himmelslichter · S. 17",
  );
  await expect(original).toContainText("Der Sand bleibt zurück");
  await expect(original).not.toContainText(
    en ? "Editorial conclusion" : "Redaktioneller Schluss",
  );
  const correction = sources.getByRole("region", {
    name: en ? "Official correction" : "Offizielle Korrektur",
  });
  await expect(correction).toContainText("Night Notes (2021)");
  await expect(correction).toContainText("EN · Revision 3");
  await expect(correction).toContainText("Star sand");
  await expect(correction).not.toContainText("Trails at Night");
  await expect(correction).not.toContainText(/(S\.|p\.) \d+/);
  await expect(correction).toContainText(
    "Casting consumes the star sand, even on a miss.",
  );
  await expect(correction).toContainText(
    en ? "Official clarification" : "Offizielle Klarstellung",
  );
  await expect(correction).toContainText("The ring marks a hit.");
  await expect(correction).toContainText(
    en ? "Editorial translation" : "Redaktionelle Übersetzung",
  );
  await expect(correction).toContainText(
    "Beim Wirken wird der Sternensand verbraucht",
  );
  await expect(correction).toContainText(
    en ? "Editorial summary" : "Redaktionelle Zusammenfassung",
  );
  await expect(correction).toContainText(
    en
      ? "Consumption does not depend on a hit."
      : "Der Verbrauch hängt nicht vom Treffer ab.",
  );
  await expect(correction).toContainText(
    en ? "Editorial conclusion" : "Redaktioneller Schluss",
  );
  await expect(correction).toContainText(
    en
      ? "wording and clarification from Night Notes"
      : "Wortlaut und Klarstellung aus Night Notes",
  );
  await expect(correction.getByRole("link")).toHaveCount(0);
  await expect(detail).toContainText(en ? "Consumed" : "Wird verbraucht");
}
