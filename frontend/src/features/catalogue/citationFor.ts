import { externalReference } from "@/shared/externalReference";
import type { PublishedRule } from "./publishedRuleViewModel";

export function citationFor(
  source: PublishedRule["sources"][number],
  language: "de" | "en",
  number?: number,
) {
  const { publication, locations } = source;
  const other = language === "de" ? "en" : "de";
  const hasLocation = (language: "de" | "en") => {
    const place = locations[language];
    return place?.section || place?.page || externalReference(place?.url);
  };
  // Page numbers belong to a particular language edition.
  const locationLanguage =
    !hasLocation(language) && hasLocation(other) ? other : language;
  const titleLanguage = publication.translations[locationLanguage]
    ? locationLanguage
    : locationLanguage === "de"
      ? "en"
      : "de";
  return {
    source,
    number,
    title: publication.translations[titleLanguage],
    titleLanguage,
    location: hasLocation(locationLanguage)
      ? locations[locationLanguage]
      : undefined,
    locationLanguage,
  };
}

export type Citation = ReturnType<typeof citationFor>;
