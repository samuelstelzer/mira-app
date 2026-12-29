import { it, expect, describe } from "vitest";
import Fastify from "fastify";
import { registerCatalogue } from "../catalogue.ts";

describe("catalogue routes", () => {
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
          version: "F",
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
        version: "F",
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
      version: "F",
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
