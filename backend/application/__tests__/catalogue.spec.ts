import { describe, it, expect } from "vitest";
import {
  readCatalogue,
  searchNames,
  readPublishedRule,
  InvalidPublishedRule,
} from "../catalogue.ts";

const spell = {
  namespace: "lantern",
  publicationId: "lantern:publication:sea",
  edition: "2024",
  conceptId: null,
  source: "Salt Atlas",
  version: "K",
  id: "lantern:spell:bless:2024",
  type: "spell",
  de: "Segnen",
  en: "Bless",
};
const other = {
  namespace: "trail",
  publicationId: null,
  edition: "2024",
  conceptId: null,
  source: null,
  version: "A",
  type: "class",
  id: "trail:class:pathfinder:2024",
  de: "Pfadfinderin",
  en: null,
};
const read = async () => [
  spell,
  other,
  { ...spell, version: "A", de: "Old" },
  { ...spell, id: "lantern:spell:sealed:2024" },
  { ...spell, namespace: "other" },
  { ...spell, type: "class" },
];
describe("readCatalogue", () => {
  it("counts only permitted identities from their selected packages", async () => {
    expect(await readCatalogue(read)).toEqual([
      { id: "spell", count: 1 },
      { id: "class", count: 1 },
    ]);
  });
  it("projects only public choice metadata in the requested category", async () => {
    expect(await readCatalogue(read, "spell")).toEqual([
      {
        id: spell.id,
        de: "Segnen",
        en: "Bless",
        category: "spell",
        edition: "2024",
        conceptId: null,
        source: "Salt Atlas",
      },
    ]);
  });
  it("keeps a single choice without leaking a restricted source or sibling", async () => {
    const row = { ...spell, conceptId: "ward", publicationId: "private" };
    const hidden = { ...row, id: "lantern:spell:sealed:2024" };
    expect(await readCatalogue(async () => [row, hidden], "spell")).toEqual([
      {
        id: spell.id,
        de: "Segnen",
        en: "Bless",
        category: "spell",
        edition: "2024",
        conceptId: "ward",
        source: null,
      },
    ]);
  });
  it("rejects a choice without a rules edition", async () => {
    await expect(
      readCatalogue(async () => [{ ...spell, edition: null }], "spell"),
    ).rejects.toThrow();
  });
  it("omits a category without an active package", async () => {
    expect(await readCatalogue(async () => [other])).toEqual([
      { id: "class", count: 1 },
    ]);
  });
  it("rejects ambiguous revisions", async () => {
    await expect(
      readCatalogue(async () => [spell, spell], "spell"),
    ).rejects.toThrow();
  });
});

const blessing = {
  ...spell,
  id: "lantern:spell:blessing:2024",
  de: "Ein Segen",
  en: "A Blessing",
};
const searchRows = async () => [
  spell,
  blessing,
  { ...spell, version: "A" },
  { ...spell, id: "lantern:spell:sealed:2024" },
  {
    ...spell,
    id: "lantern:spell:dawn:2024",
    de: "Morgenrot",
    en: "Dawn",
    description: { en: "Bless" },
    source: "Bless",
  },
  {
    namespace: "trail",
    publicationId: null,
    edition: "2024",
    conceptId: null,
    source: null,
    version: "A",
    type: "class",
    id: "trail:class:pathfinder:2024",
    de: "Pfadfinderin",
    en: "Pathfinder",
  },
];
describe("searchNames", () => {
  it("omits a title without a grant for its publication", async () => {
    const row = { ...spell, publicationId: "unlisted", source: "Private" };
    expect(await searchNames(async () => [row], "Bless")).toMatchObject([
      { source: null },
    ]);
  });
  it("rejects a matching row without a rules edition", async () => {
    await expect(
      searchNames(async () => [{ ...spell, edition: null }], "Bless"),
    ).rejects.toThrow("Missing search edition");
  });
  const alternative = {
    name: "Lunar Guard",
    language: "en",
    kind: "alternative",
  } as const;
  const former = {
    name: "Silver Shelter",
    language: "en",
    kind: "historical",
  } as const;
  const ward = {
    ...spell,
    id: "lantern:spell:moon-ward:2014",
    edition: "2014",
    conceptId: "ward",
    de: "Mondschutz",
    en: "Moon Ward",
    recordedNames: [alternative, former, alternative].map((record) => ({
      ...record,
      access: "public" as const,
    })),
  };
  it("projects only permitted matches with their explicit concept and edition", async () => {
    const next = {
      ...ward,
      id: "lantern:spell:moon-ward:2024",
      edition: "2024",
      recordedNames: [],
    };
    const rows = async () => [
      ward,
      next,
      { ...ward, id: "lantern:spell:sealed:2024" },
    ];
    expect(await searchNames(rows, "Moon Ward")).toMatchObject([
      { id: ward.id, conceptId: "ward", edition: "2014" },
      { id: next.id, conceptId: "ward", edition: "2024" },
    ]);
    expect(await searchNames(rows, "Silver Shelter")).toMatchObject([
      { id: ward.id, matched: former },
    ]);
  });
  it.each([
    [" lunar GUARD ", alternative],
    ["shelter", former],
  ] as const)(
    "returns one variant with the recorded reason for %s",
    async (query, matched) => {
      expect(
        await searchNames(async () => [ward, { ...ward, version: "C" }], query),
      ).toEqual([
        {
          id: ward.id,
          edition: "2014",
          conceptId: "ward",
          source: "Salt Atlas",
          de: ward.de,
          en: ward.en,
          category: "spell",
          matched,
          exact: matched === alternative,
        },
      ]);
    },
  );
  it("uses an exact historical name before any partial name", async () => {
    const row = {
      ...ward,
      en: "Silver Shelter II",
      recordedNames: [
        { ...alternative, name: "Silver Shelter I", access: "public" as const },
        ...ward.recordedNames,
      ],
    };
    expect(
      await searchNames(async () => [row], "Silver Shelter"),
    ).toMatchObject([{ matched: former, exact: true }]);
  });
  it("excludes restricted names even on an allowed entry", async () => {
    const row = {
      ...ward,
      recordedNames: [{ ...former, access: "restricted" as const }],
    };
    expect(await searchNames(async () => [row], "Silver Shelter")).toEqual([]);
  });
  it("prefers the current name at equal strength", async () => {
    expect(await searchNames(async () => [ward], "ar")).toMatchObject([
      { matched: "en", exact: false },
    ]);
  });
  it("does not expose recorded names in category rows", async () => {
    expect(await readCatalogue(async () => [ward], "spell")).toEqual([
      {
        id: ward.id,
        de: ward.de,
        en: ward.en,
        category: "spell",
        edition: "2014",
        conceptId: "ward",
        source: "Salt Atlas",
      },
    ]);
  });
  it.each([
    ["l", false],
    ["less", false],
    [" bLeSs ", true],
  ] as const)(
    "matches one contiguous part of each permitted name for %s",
    async (q, exact) => {
      expect(await searchNames(searchRows, q)).toEqual([
        {
          id: spell.id,
          edition: "2024",
          conceptId: null,
          source: "Salt Atlas",
          category: "spell",
          de: "Segnen",
          en: "Bless",
          matched: "en",
          exact,
        },
        {
          id: blessing.id,
          edition: "2024",
          conceptId: null,
          source: "Salt Atlas",
          category: "spell",
          de: "Ein Segen",
          en: "A Blessing",
          matched: "en",
          exact: false,
        },
      ]);
    },
  );
  it.each(["   ", "nbl", "ble ss", "lantern", "%", "_"])(
    "excludes non-name matches for %s",
    async (q) => {
      expect(await searchNames(searchRows, q)).toEqual([]);
    },
  );
  it("finds another kind only once across both names", async () => {
    expect(await searchNames(searchRows, "find")).toEqual([
      {
        id: "trail:class:pathfinder:2024",
        category: "class",
        edition: "2024",
        conceptId: null,
        source: null,
        de: "Pfadfinderin",
        en: "Pathfinder",
        matched: "both",
        exact: false,
      },
    ]);
  });
  it("retains the strongest language when both names match", async () => {
    expect(
      await searchNames(
        async () => [{ ...spell, de: "Bless", en: "A Blessing" }],
        "bless",
      ),
    ).toMatchObject([{ matched: "de", exact: true }]);
  });
});

describe("readPublishedRule", () => {
  const title = { name: "Salt Atlas", abbreviation: "SA" };
  const citation = {
    publicationId: spell.publicationId,
    publication: { year: 2024, translations: { en: title } },
    locations: { en: { page: 14 } },
  };
  const entry = {
    ...spell,
    rank: 1,
    description: { en: "Light" },
    citations: [citation],
  };
  it("shows a repeated citation once and retains distinct pages, notices and publications", async () => {
    const notice = {
      rightsHolder: "Atlas",
      license: "Example",
      de: [{ text: "Hinweis" }],
      en: [{ text: "Notice" }],
    };
    const first = { ...citation, notice };
    const second = { ...first, locations: { en: { page: 17 } } };
    const other = { ...first, notice: { ...notice, license: "Alternative" } };
    const citations = [
      first,
      second,
      structuredClone(first),
      other,
      { ...first, publicationId: "lantern:publication:hill" },
    ];
    const result = await readPublishedRule(
      async () => [{ ...entry, citations }],
      spell.id,
    );
    expect(result?.sources).toMatchObject([
      { locations: first.locations, notice },
      { locations: second.locations, notice },
      { locations: other.locations, notice: other.notice },
      { locations: first.locations, notice },
    ]);
  });
  it("reads the credited Hill Almanac translation only through the catalogue", async () => {
    const id = "lantern:spell:hill-bless:2024";
    const rows = async () => [
      {
        ...entry,
        id,
        citations: [
          {
            ...citation,
            publicationId: "lantern:publication:hill",
            publication: {
              year: 2024,
              translations: {
                en: { name: "Hill Almanac", abbreviation: "HA" },
              },
            },
          },
        ],
        reviewedTranslation: { text: "Licht", credit: "Mira" },
      },
    ];
    expect(await readPublishedRule(rows, id, "catalogue")).toMatchObject({
      description: { en: "Light", de: "Licht" },
      editorialCredit: "Mira",
    });
    expect(await readPublishedRule(rows, id, "search")).toBeNull();
  });
  it("keeps catalogue evidence and related choices within its own grants", async () => {
    const id = "lantern:spell:bless:2014";
    const notice = {
      rightsHolder: "Atlas",
      license: "Example",
      de: [{ text: "Hinweis" }],
      en: [{ text: "Notice" }],
    };
    const notes = [
      { kind: "summary", credit: "Mira", de: "Licht", en: "Light" },
    ];
    const current = {
      ...entry,
      conceptId: "bless",
      id,
      edition: "2014",
      citations: [
        { ...citation, notes, notice },
        {
          ...citation,
          publicationId: "private",
          notes,
          notice: { ...notice, rightsHolder: "Hidden" },
        },
      ],
    };
    const rows = async () => [
      current,
      { ...entry, conceptId: "bless" },
      { ...entry, conceptId: "bless", id: "lantern:spell:moon-ward:2024" },
    ];
    expect(await readPublishedRule(rows, id)).toBeNull();
    expect(
      await readPublishedRule(
        rows,
        "lantern:spell:moon-ward:2024",
        "catalogue",
      ),
    ).toBeNull();
    const result = await readPublishedRule(rows, id, "catalogue");
    expect(result).toMatchObject({
      id,
      edition: "2014",
      description: { en: "Light" },
      related: [{ id: spell.id }],
      sources: [{ notes, notice }],
    });
    const nameOnly = "lantern:spell:beacon:2024";
    const limited = await readPublishedRule(
      async () => [{ ...current, id: nameOnly }],
      nameOnly,
      "catalogue",
    );
    expect(limited?.sources).toEqual([
      { publication: citation.publication, locations: citation.locations },
    ]);
  });
  it("offers only explicitly related permitted variants in the selected revision", async () => {
    const ward = {
      ...entry,
      conceptId: "ward",
      id: "lantern:spell:moon-ward:2014",
      edition: "2014",
    };
    const next = {
      ...ward,
      id: "lantern:spell:moon-ward:2024",
      edition: "2024",
      de: "Mondschutz",
      en: "Moon Ward",
    };
    const result = await readPublishedRule(
      async () => [
        ward,
        next,
        { ...next, version: "A" },
        { ...next, id: "lantern:spell:sealed:2024" },
        { ...next, id: spell.id, conceptId: null },
      ],
      ward.id,
    );
    expect(result).toMatchObject({
      related: [
        {
          id: next.id,
          edition: "2024",
          de: "Mondschutz",
          en: "Moon Ward",
          source: "Salt Atlas",
        },
      ],
    });
  });
  it.each([
    ["Licht", "Licht", undefined],
    [undefined, "Glanz", "Lektorat"],
  ])(
    "prefers the permitted official wording %s before a reviewed translation",
    async (official, expected, credit) => {
      const result = await readPublishedRule(
        async () => [
          {
            ...entry,
            description: {
              ...entry.description,
              ...(official ? { de: official } : {}),
            },
            reviewedTranslation: { text: "Glanz", credit: "Lektorat" },
          },
        ],
        spell.id,
      );
      expect(result).toMatchObject({
        description: { de: expected, en: "Light" },
      });
      expect(
        result && "editorialCredit" in result
          ? result.editorialCredit
          : undefined,
      ).toBe(credit);
    },
  );
  it("reads just the granted variant and public evidence", async () => {
    const rows = async () => [
      { ...entry, version: "A", de: "Old" },
      {
        ...entry,
        prepared: true,
        citations: [citation, { ...citation, publicationId: "private" }],
      },
    ];
    expect(await readPublishedRule(rows, spell.id)).toEqual({
      id: spell.id,
      category: "spell",
      edition: "2024",
      de: "Segnen",
      en: "Bless",
      rank: 1,
      description: { en: "Light" },
      sources: [
        { publication: citation.publication, locations: citation.locations },
      ],
    });
  });
  it("does not read an ungranted identity", async () => {
    expect(
      await readPublishedRule(async () => {
        throw Error("unexpected read");
      }, "lantern:spell:sealed:2024"),
    ).toBeNull();
  });
  it("does not turn a name grant into permission to read either wording", async () => {
    const id = "lantern:spell:beacon:2024";
    const result = await readPublishedRule(
      async () => [
        {
          ...entry,
          id,
          citations: [{ ...citation, notes: ["Restricted"] }],
          reviewedTranslation: { text: "Restricted", credit: "Internal" },
        },
      ],
      id,
    );
    expect(result).not.toBeNull();
    expect(JSON.stringify(result)).not.toContain("Restricted");
    expect(result).not.toHaveProperty("description");
    expect(result).not.toHaveProperty("editorialCredit");
  });
  it("reports a broken mandatory citation without substituting another edition", async () => {
    const rows = async () => [
      { ...entry, citations: [{ ...citation, publication: null }] },
      { ...entry, id: "lantern:spell:moon-ward:2014" },
    ];
    await expect(readPublishedRule(rows, spell.id)).rejects.toThrow(
      "Invalid published rule",
    );
  });
});

describe("catalogue reading grants", () => {
  const publicationId = "tidebook:publication:guide";
  const citation = {
    publicationId,
    publication: {},
    locations: {
      de: { section: "Formen", page: 12 },
      en: { section: "Forms", page: 15 },
    },
  };
  const focus = {
    id: "tidebook:equipment:focus:2024",
    namespace: "tidebook",
    version: "A",
    type: "equipment",
    edition: "2024",
    conceptId: null,
    publicationId,
    source: "Tidebook",
    de: "Fokus",
    en: "Focus",
    citations: [citation],
    description: { de: "Ohne Hülle.", en: "Without a case." },
    forms: [
      {
        name: { de: "Kristall", en: "Crystal" },
        weightKg: { value: 0.5 },
        costGoldPieces: { value: 10 },
      },
    ],
  };
  const profile = {
    hitPoints: {
      fixed: { value: 45 },
      roll: { count: 6, faces: 10, modifier: 12 },
    },
    initiative: { fixed: { value: 10 }, modifier: { value: 0 } },
  };
  const creature = {
    ...focus,
    id: "tidebook:creature:sentinel:2024",
    type: "creature",
    profile,
  };
  const read = async () => [creature, { ...focus, profile }];
  it("denies profile access from search", async () => {
    expect(await readPublishedRule(read, creature.id)).toBeNull();
  });
  it("keeps the zero modifier without exposing equipment fields", async () => {
    const detail = await readPublishedRule(read, creature.id, "catalogue");
    expect(detail).toMatchObject({ profile });
    expect(detail).not.toHaveProperty("forms");
  });
  it("omits profile fields from focus forms", async () => {
    expect(
      await readPublishedRule(read, focus.id, "catalogue"),
    ).not.toHaveProperty("profile");
  });
  const variants = async () => [
    focus,
    { ...focus, version: "B" },
    { ...focus, id: "other" },
  ];
  it("counts the approved revision once", async () => {
    expect(await readCatalogue(variants)).toEqual([
      { id: "equipment", count: 1 },
    ]);
  });
  it("omits forms from the list", async () => {
    expect((await readCatalogue(variants, "equipment"))[0]).not.toHaveProperty(
      "forms",
    );
  });
  it("excludes the focus from search", async () => {
    expect(await searchNames(variants, "Focus")).toEqual([]);
  });
  it("denies direct focus reads from search", async () => {
    expect(await readPublishedRule(variants, focus.id)).toBeNull();
  });
  it("returns the exact cited focus", async () => {
    expect(
      await readPublishedRule(variants, focus.id, "catalogue"),
    ).toMatchObject({
      forms: focus.forms,
      description: focus.description,
    });
  });
  it("preserves wording when forms are missing", async () => {
    const result = await readPublishedRule(
      async () => [{ ...focus, forms: undefined }],
      focus.id,
      "catalogue",
    );
    expect(result).not.toHaveProperty("forms");
    expect(result).toMatchObject({ description: focus.description });
  });
  it.each(
    [
      [],
      [{ ...citation, publicationId: "other" }],
      [{ ...citation, publication: null }],
      [citation, citation],
    ].map((citations) => ({ citations })),
  )(
    "rejects missing or ambiguous evidence $citations",
    async ({ citations }) => {
      await expect(
        readPublishedRule(
          async () => [{ ...focus, citations }],
          focus.id,
          "catalogue",
        ),
      ).rejects.toThrow(InvalidPublishedRule);
    },
  );
});
