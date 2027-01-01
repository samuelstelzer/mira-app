import { it, expect, describe } from "vitest";
import Fastify from "fastify";
import { registerCatalogue } from "../catalogue.ts";

describe("catalogue routes", () => {
  it.each([
    ["?from=catalogue", 200],
    ["", 404],
    ["?from=catalogue&from=search", 404],
  ] as const)(
    "checks the exact catalogue grant for %s",
    async (query, status) => {
      const api = Fastify();
      const id = "lantern:spell:hill-bless:2024";
      registerCatalogue(api, async () => [
        {
          id,
          namespace: "lantern",
          version: "K",
          type: "spell",
          de: "Segnen",
          en: "Bless",
          edition: "2024",
          conceptId: null,
          source: "Hill Almanac",
          publicationId: "lantern:publication:hill",
          citations: [
            {
              publicationId: "lantern:publication:hill",
              publication: {
                year: 2024,
                translations: {
                  en: { name: "Hill Almanac", abbreviation: "HA" },
                },
              },
              locations: { en: { page: 31 } },
            },
          ],
          description: { en: "A bell rings." },
          reviewedTranslation: { text: "Eine Glocke läutet.", credit: "Mira" },
        },
      ]);
      try {
        const result = await api.inject({
          url: "/api/rules/" + encodeURIComponent(id) + query,
        });
        expect(result.statusCode).toBe(status);
        expect(result.headers["cache-control"]).toBe("no-store");
        expect(result.json()).toMatchObject(
          status === 200
            ? {
                id,
                description: { de: "Eine Glocke läutet.", en: "A bell rings." },
                editorialCredit: "Mira",
              }
            : { code: "rule_unavailable" },
        );
      } finally {
        await api.close();
      }
    },
  );
  it("returns a single catalogue choice across citations without exposing search reasons", async () => {
    const api = Fastify();
    const choice = {
      id: "lantern:spell:bless:2014",
      conceptId: "bless",
      edition: "2014",
      source: "Salt Atlas",
      de: "Segnen",
      en: "Bless",
    };
    registerCatalogue(api, async () => [
      {
        ...choice,
        namespace: "lantern",
        version: "K",
        type: "spell",
        publicationId: "lantern:publication:sea",
        citations: ["sea", "hill"].map((name) => ({
          publicationId: "lantern:publication:" + name,
          publication: {},
          locations: {},
        })),
      },
    ]);
    try {
      const response = await api.inject({ url: "/api/catalogue/spell" });
      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual([{ ...choice, category: "spell" }]);
    } finally {
      await api.close();
    }
  });
  it("returns the selected wording and only the permitted related identity", async () => {
    const api = Fastify();
    const current = {
      namespace: "lantern",
      version: "K",
      type: "spell",
      id: "lantern:spell:moon-ward:2024",
      de: "Mondschutz",
      en: "Moon Ward",
      edition: "2024",
      conceptId: "ward",
      source: "Hill Almanac",
      publicationId: "lantern:publication:hill",
      citations: [
        {
          publicationId: "lantern:publication:hill",
          publication: {
            year: 2024,
            translations: { en: { name: "Hill Almanac", abbreviation: "HA" } },
          },
          locations: {},
        },
      ],
      reviewedTranslation: { text: "Kreis", credit: "Mira" },
      description: { en: "Circle" },
    };
    const previous = {
      ...current,
      id: "lantern:spell:moon-ward:2014",
      edition: "2014",
      publicationId: "private",
      source: "Hidden",
    };
    registerCatalogue(api, async () => [
      current,
      previous,
      { ...previous, id: "lantern:spell:sealed:2024" },
    ]);
    try {
      const response = await api.inject({
        url: "/api/rules/" + encodeURIComponent(current.id),
      });
      expect(response.statusCode).toBe(200);
      expect(response.json()).toMatchObject({
        description: { de: "Kreis", en: "Circle" },
        editorialCredit: "Mira",
      });
      expect(response.json().related).toEqual([
        {
          id: previous.id,
          edition: "2014",
          de: "Mondschutz",
          en: "Moon Ward",
          source: null,
        },
      ]);
    } finally {
      await api.close();
    }
  });
  it.each([
    ["lantern:spell:sealed:2024", 404, "rule_unavailable"],
    ["lantern:spell:bless:2024", 500, "invalid_rule"],
  ] as const)(
    "protects or reports a broken reference for %s",
    async (id, status, code) => {
      const api = Fastify();
      registerCatalogue(api, async () => [
        {
          id,
          namespace: "lantern",
          version: "K",
          type: "spell",
          de: "Private",
          en: null,
          edition: "2024",
          conceptId: null,
          publicationId: null,
          source: null,
          citations: [
            {
              publicationId: "lantern:publication:sea",
              publication: null,
              locations: {},
            },
          ],
        },
      ]);
      try {
        const result = await api.inject({
          url: "/api/rules/" + encodeURIComponent(id),
        });
        expect(result.statusCode).toBe(status);
        expect(result.json()).toEqual({ code });
        expect(result.headers["cache-control"]).toBe("no-store");
      } finally {
        await api.close();
      }
    },
  );
  it.each([
    "/api/catalogue",
    "/api/catalogue/spell",
    "/api/catalogue/class",
    "/api/catalogue/equipment",
    "/api/catalogue/creature",
    "/api/name-search?q=x",
  ])("hides private errors at %s", async (url) => {
    const api = Fastify();
    registerCatalogue(api, async () => {
      throw new Error("Private");
    });
    try {
      const response = await api.inject({ url });
      expect(response.statusCode).toBe(503);
      expect(response.json()).toEqual({ code: "catalogue_unavailable" });
      expect(response.headers["cache-control"]).toBe("no-store");
    } finally {
      await api.close();
    }
  });
  it.each(["", "?q=%20", "?q=a&q=b"])(
    "rejects ambiguous or missing query %s",
    async (suffix) => {
      const api = Fastify();
      registerCatalogue(api, async () => []);
      try {
        const response = await api.inject({ url: "/api/name-search" + suffix });
        expect(response.statusCode).toBe(400);
        expect(response.json()).toEqual({ code: "invalid_query" });
      } finally {
        await api.close();
      }
    },
  );
  it("returns only the strongest recorded name with the public source title", async () => {
    const api = Fastify();
    const matched = {
      name: "Silberhort",
      language: "de",
      kind: "historical",
    } as const;
    const id = "lantern:spell:moon-ward:2014";
    registerCatalogue(api, async () => [
      {
        namespace: "lantern",
        publicationId: "lantern:publication:sea",
        version: "K",
        id,
        edition: "2014",
        conceptId: "ward",
        source: "Salt Atlas",
        type: "spell",
        en: "Moon Ward",
        de: null,
        recordedNames: [{ ...matched, access: "public" }],
      },
    ]);
    try {
      const response = await api.inject({
        url: "/api/name-search?q=Silberhort",
      });
      expect(response.json()).toEqual([
        {
          id,
          edition: "2014",
          conceptId: "ward",
          source: "Salt Atlas",
          category: "spell",
          de: null,
          en: "Moon Ward",
          matched,
          exact: true,
        },
      ]);
    } finally {
      await api.close();
    }
  });
  it("returns only permitted name matches with their reason", async () => {
    const api = Fastify();
    const row = {
      namespace: "lantern",
      publicationId: "lantern:publication:sea",
      version: "K",
      id: "lantern:spell:bless:2024",
      edition: "2024",
      conceptId: null,
      source: "Salt Atlas",
      type: "spell",
      de: "Segnen",
      en: "Bless",
    };
    registerCatalogue(api, async () => [row, { ...row, version: "B" }]);
    try {
      const response = await api.inject({
        url: "/api/name-search?q=%20BLeSS&version=B",
      });
      expect(response.headers["cache-control"]).toBe("no-store");
      expect(response.json()).toEqual([
        {
          id: row.id,
          edition: "2024",
          conceptId: null,
          source: "Salt Atlas",
          category: "spell",
          de: "Segnen",
          en: "Bless",
          matched: "en",
          exact: true,
        },
      ]);
    } finally {
      await api.close();
    }
  });
  it("does not turn a client parameter into a reading grant", async () => {
    const api = Fastify();
    registerCatalogue(api, async () => [
      {
        namespace: "lantern",
        publicationId: "lantern:publication:sea",
        version: "A",
        id: "lantern:spell:bless:2024",
        edition: "2024",
        conceptId: null,
        source: "Salt Atlas",
        type: "spell",
        de: "Private",
        en: null,
      },
    ]);
    try {
      const response = await api.inject({
        url: "/api/catalogue/spell?version=A",
      });
      expect(response.json()).toEqual([]);
    } finally {
      await api.close();
    }
  });
});
