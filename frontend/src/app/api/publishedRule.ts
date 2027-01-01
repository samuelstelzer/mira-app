import { array, integer, InvalidResponse, object, text } from "./validation";
import { equipmentForms, creatureProfile } from "./readingProperties";
import { spellComponents } from "./spellComponents";

function label(value: unknown) {
  const name = text(value);
  if (!name.trim()) throw new InvalidResponse();
  return name;
}
function localized<T>(value: unknown, parse: (v: unknown) => T) {
  const fields = object(value, ["de", "en"]);
  return {
    ...("de" in fields ? { de: parse(fields.de) } : {}),
    ...("en" in fields ? { en: parse(fields.en) } : {}),
  };
}
function location(value: unknown) {
  const place = object(value, ["section", "page", "url"]);
  return {
    ...("section" in place ? { section: label(place.section) } : {}),
    ...("url" in place ? { url: label(place.url) } : {}),
    ...("page" in place ? { page: integer(place.page, 1) } : {}),
  };
}
function readingNote(value: unknown) {
  const row = object(value, ["kind", "credit", "de", "en"]);
  const { kind } = row;
  if (kind !== "clarification" && kind !== "summary" && kind !== "conclusion")
    throw new InvalidResponse();
  return {
    kind,
    credit: label(row.credit),
    de: label(row.de),
    en: label(row.en),
  } as const;
}
function noticeText(value: unknown) {
  const parts = array(value);
  if (!parts.length) throw new InvalidResponse();
  return parts.map((item) => {
    const part = object(item, ["text", "url"]);
    return {
      text: label(part.text),
      ...("url" in part ? { url: label(part.url) } : {}),
    };
  });
}
function readingNotice(value: unknown) {
  const row = object(value, [
    "rightsHolder",
    "license",
    "allowCollapse",
    "de",
    "en",
  ]);
  if ("allowCollapse" in row && typeof row.allowCollapse !== "boolean")
    throw new InvalidResponse();
  return {
    rightsHolder: label(row.rightsHolder),
    license: label(row.license),
    ...(typeof row.allowCollapse === "boolean"
      ? { allowCollapse: row.allowCollapse }
      : {}),
    de: noticeText(row.de),
    en: noticeText(row.en),
  };
}
function citation(value: unknown) {
  const row = object(value, ["publication", "locations", "notes", "notice"]);
  const publication = object(row.publication, [
    "year",
    "translations",
    "revision",
  ]);
  const translations = localized(publication.translations, (v) => {
    const title = object(v, ["name", "abbreviation"]);
    return { name: label(title.name), abbreviation: label(title.abbreviation) };
  });
  if (!translations.de && !translations.en) throw new InvalidResponse();
  return {
    publication: {
      year: integer(publication.year, 1),
      translations,
      ...("revision" in publication
        ? { revision: label(publication.revision) }
        : {}),
    },
    ...("notes" in row ? { notes: array(row.notes).map(readingNote) } : {}),
    ...("notice" in row ? { notice: readingNotice(row.notice) } : {}),
    locations: localized(row.locations, location),
  };
}
function relatedVariants(value: unknown, id: string) {
  const seen = new Set([id]);
  return array(value).map((item) => {
    const row = object(item, ["id", "de", "en", "source", "edition"]);
    const target = label(row.id);
    const de = row.de === null ? null : label(row.de);
    const en = row.en === null ? null : label(row.en);
    if (seen.has(target) || (!de && !en)) throw new InvalidResponse();
    seen.add(target);
    return {
      id: target,
      de,
      en,
      edition: label(row.edition),
      source: row.source === null ? null : label(row.source),
    };
  });
}
function publishedRule(value: unknown, id: string, from?: "catalogue") {
  const row = object(value, [
    "id",
    "de",
    "en",
    "category",
    "edition",
    "rank",
    "hitDie",
    "description",
    "editorialCredit",
    "related",
    "profile",
    "forms",
    "components",
    "sources",
  ]);
  const { category } = row;
  const de = row.de === null ? null : label(row.de);
  const en = row.en === null ? null : label(row.en);
  if (
    row.id !== id ||
    (!de && !en) ||
    (category !== "spell" &&
      category !== "class" &&
      category !== "equipment" &&
      category !== "creature")
  )
    throw new InvalidResponse();
  const base = {
    id,
    edition: label(row.edition),
    category,
    de,
    en,
    sources: array(row.sources).map(citation),
  } as const;
  if (category === "equipment" || category === "creature") {
    const source = base.sources[0];
    const description = localized(row.description, label);
    if (
      (category === "equipment" ? "profile" in row : "forms" in row) ||
      !from ||
      !de ||
      !en ||
      !description.de ||
      !description.en ||
      base.sources.length !== 1 ||
      !source ||
      source.notes ||
      source.notice ||
      !source.locations.de?.section ||
      !source.locations.en?.section ||
      !source.locations.de.page ||
      !source.locations.en.page ||
      source.locations.de.url ||
      source.locations.en.url ||
      "hitDie" in row ||
      "rank" in row ||
      "components" in row ||
      "editorialCredit" in row ||
      "related" in row
    )
      throw new InvalidResponse();
    return {
      ...base,
      description,
      ...("profile" in row ? { profile: creatureProfile(row.profile) } : {}),
      ...("forms" in row ? { forms: equipmentForms(row.forms) } : {}),
    };
  }
  if ("forms" in row || "profile" in row) throw new InvalidResponse();
  if (category === "class") {
    if (
      "rank" in row ||
      "components" in row ||
      "description" in row ||
      "editorialCredit" in row ||
      "related" in row
    )
      throw new InvalidResponse();
    return { ...base, hitDie: integer(row.hitDie, 1) };
  }
  if ("hitDie" in row || ("rank" in row && integer(row.rank, 0) > 9))
    throw new InvalidResponse();
  const description =
    "description" in row ? localized(row.description, label) : undefined;
  if ("editorialCredit" in row && !description?.de) throw new InvalidResponse();
  return {
    ...base,
    ...("rank" in row ? { rank: integer(row.rank, 0) } : {}),
    ...(description ? { description } : {}),
    ...("editorialCredit" in row
      ? { editorialCredit: label(row.editorialCredit) }
      : {}),
    ...("related" in row ? { related: relatedVariants(row.related, id) } : {}),
    ...("components" in row
      ? { components: spellComponents(row.components) }
      : {}),
  };
}
export async function fetchPublishedRule(
  id: string,
  signal: AbortSignal,
  from?: "catalogue",
) {
  const response = await fetch(
    "/api/rules/" + encodeURIComponent(id) + (from ? "?from=catalogue" : ""),
    {
      signal,
      cache: "no-store",
    },
  );
  if (response.status === 404 || response.status === 500)
    return response.status;
  if (response.status !== 200) throw new Error("Read failed");
  return publishedRule(await response.json(), id, from);
}
