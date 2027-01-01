import { afterEach, describe, it, expect, vi } from "vitest";
import { catalogueAdapter } from "@/app/catalogueAdapter";
describe("catalogueAdapter", () => {
  afterEach(() => vi.unstubAllGlobals());
  const signal = new AbortController().signal;
  const entry = { id: "opaque", de: null, en: "Beacon" };
  const rule = { ...entry, category: "spell", edition: "2024", sources: [] };
  it("reads a catalogue citation with its revision and signed conclusion", async () => {
    const data = {
      ...rule,
      sources: [
        {
          publication: {
            year: 2024,
            revision: "2",
            translations: { en: { name: "Atlas", abbreviation: "A" } },
          },
          locations: {},
          notice: {
            rightsHolder: "North Press",
            license: "Sample licence",
            allowCollapse: true,
            de: [{ text: "Bearbeitet." }],
            en: [
              { text: "Adapted." },
              { text: "Terms", url: "https://example.org/terms" },
            ],
          },
          notes: [
            { kind: "conclusion", credit: "Mira", de: "Licht", en: "Light" },
          ],
        },
      ],
    };
    const fetch = vi.fn(async () => Response.json(data));
    vi.stubGlobal("fetch", fetch);
    expect(
      await catalogueAdapter.read({ id: "opaque", from: "catalogue" }, signal),
    ).toEqual({ kind: "rule", rule: data });
    expect(fetch).toHaveBeenCalledWith("/api/rules/opaque?from=catalogue", {
      signal,
      cache: "no-store",
    });
  });
  it.each([
    { allowCollapse: "yes" },
    { en: [] },
    { de: [{ text: "" }] },
    { license: " " },
    { html: "<b>" },
  ])("rejects malformed or ambiguous notices %#", async (change) => {
    const source = {
      publication: {
        year: 2024,
        translations: { en: { name: "Atlas", abbreviation: "A" } },
      },
      locations: {},
      notice: {
        rightsHolder: "Press",
        license: "Licence",
        de: [{ text: "Text" }],
        en: [{ text: "Text" }],
        ...change,
      },
    };
    vi.stubGlobal("fetch", async () =>
      Response.json({ ...rule, sources: [source] }),
    );
    await expect(
      catalogueAdapter.read({ id: "opaque" }, signal),
    ).rejects.toMatchObject({ reason: "contract" });
  });
  it("keeps the translation credit and the precise related variant", async () => {
    const data = {
      ...rule,
      description: { de: "Licht" },
      editorialCredit: "Redaktion",
      related: [{ ...entry, id: "new", edition: "2014", source: null }],
    };
    vi.stubGlobal("fetch", async () => Response.json(data));
    expect(await catalogueAdapter.read({ id: "opaque" }, signal)).toEqual({
      kind: "rule",
      rule: data,
    });
  });
  it.each([{ kind: "claim" }, { credit: " " }, { de: "" }])(
    "rejects a malformed source note %#",
    async (change) => {
      const source = {
        publication: {
          year: 2024,
          translations: { en: { name: "Atlas", abbreviation: "A" } },
        },
        locations: {},
        notes: [
          {
            kind: "summary",
            credit: "Mira",
            de: "Licht",
            en: "Light",
            ...change,
          },
        ],
      };
      vi.stubGlobal("fetch", async () =>
        Response.json({ ...rule, sources: [source] }),
      );
      await expect(
        catalogueAdapter.read({ id: "opaque", from: "catalogue" }, signal),
      ).rejects.toMatchObject({ reason: "contract" });
    },
  );
  it("reads a name-only variant without personal values", async () => {
    vi.stubGlobal("fetch", async () => Response.json(rule));
    expect(await catalogueAdapter.read({ id: "opaque" }, signal)).toEqual({
      kind: "rule",
      rule,
    });
  });
  it.each([
    { id: "other" },
    { prepared: true },
    { editorialCredit: "Mira" },
    { related: [{ ...entry, edition: "2014", source: null }] },
    {
      related: [
        { id: "next", edition: "2024", source: null, de: null, en: null },
      ],
    },
    { rank: 10 },
    { sources: [{ publication: null }] },
  ])("refuses a wrong or invalid detail %#", async (change) => {
    vi.stubGlobal("fetch", async () => Response.json({ ...rule, ...change }));
    await expect(
      catalogueAdapter.read({ id: "opaque" }, signal),
    ).rejects.toMatchObject({ reason: "contract" });
  });
  it.each([
    [404, "unavailable"],
    [500, "integrity"],
    [503, "network"],
  ] as const)("distinguishes detail failure %s", async (status, reason) => {
    vi.stubGlobal("fetch", async () => new Response(null, { status }));
    await expect(
      catalogueAdapter.read({ id: "opaque" }, signal),
    ).rejects.toMatchObject({ reason });
  });
  const choice = {
    ...entry,
    category: "spell",
    edition: "2014",
    conceptId: "ward",
    source: "Salt Atlas",
  };
  it("retains variant metadata and the English-only name for the requested kind", async () => {
    const fetch = vi.fn(async () => Response.json([choice]));
    vi.stubGlobal("fetch", fetch);
    expect(await catalogueAdapter.read("spell", signal)).toEqual({
      kind: "entries",
      entries: [choice],
    });
    expect(fetch).toHaveBeenCalledWith("/api/catalogue/spell", {
      signal,
      cache: "no-store",
    });
  });
  it.each([
    [choice, choice],
    [{ ...choice, en: null }],
    [{ ...choice, category: "class" }],
    [{ ...choice, edition: " " }],
    [{ ...choice, conceptId: "" }],
    [{ ...choice, source: false }],
    [{ ...choice, character: "private" }],
  ])("rejects malformed or duplicate entries %#", async (...rows) => {
    vi.stubGlobal("fetch", async () => Response.json(rows));
    await expect(catalogueAdapter.read("spell", signal)).rejects.toMatchObject({
      reason: "contract",
    });
  });
  it("rejects unknown categories", async () => {
    vi.stubGlobal("fetch", async () =>
      Response.json([{ id: "other", count: 0 }]),
    );
    await expect(
      catalogueAdapter.read(undefined, signal),
    ).rejects.toMatchObject({ reason: "contract" });
  });
  const match = {
    ...entry,
    conceptId: "ward",
    edition: "2014",
    source: "Salt Atlas",
    category: "spell",
    matched: "en",
    exact: true,
  };
  it("retains a recorded German name without a current German translation", async () => {
    const row = {
      ...match,
      matched: { name: "Leuchtfeuer", language: "de", kind: "historical" },
    };
    vi.stubGlobal("fetch", async () => Response.json([row]));
    expect(
      await catalogueAdapter.read({ query: "Leuchtfeuer" }, signal),
    ).toEqual({
      kind: "matches",
      entries: [row],
    });
  });
  it("encodes the full query independently of the catalogue", async () => {
    const fetch = vi.fn(async () => Response.json([match]));
    vi.stubGlobal("fetch", fetch);
    expect(await catalogueAdapter.read({ query: "B & ?" }, signal)).toEqual({
      kind: "matches",
      entries: [match],
    });
    expect(fetch).toHaveBeenCalledWith("/api/name-search?q=B%20%26%20%3F", {
      signal,
      cache: "no-store",
    });
  });
  it.each([
    { ...match, matched: { name: " ", language: "en", kind: "historical" } },
    {
      ...match,
      matched: { name: "Guard", language: "fr", kind: "alternative" },
    },
    { ...match, matched: { name: "Guard", language: "en", kind: "guess" } },
    {
      ...match,
      matched: {
        name: "Guard",
        language: "en",
        kind: "alternative",
        access: "public",
      },
    },
    { ...match, conceptId: " " },
    { ...match, edition: null },
    { ...match, source: "" },
    { ...match, category: "unknown" },
    { ...match, exact: 1 },
    { ...match, matched: "de" },
    { ...match, matched: "both" },
    { ...match, matched: "fr" },
    { ...match, notes: "private" },
  ])("rejects malformed search data %#", async (row) => {
    vi.stubGlobal("fetch", async () => Response.json([row]));
    await expect(
      catalogueAdapter.read({ query: "B" }, signal),
    ).rejects.toMatchObject({ reason: "contract" });
  });
  it("maps a failed request separately", async () => {
    vi.stubGlobal("fetch", async () => new Response(null, { status: 503 }));
    await expect(
      catalogueAdapter.read(undefined, signal),
    ).rejects.toMatchObject({ reason: "network" });
  });
});
