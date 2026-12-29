import { it, expect, describe } from "vitest";
import Fastify from "fastify";
import { registerCatalogue } from "../catalogue.ts";

describe("catalogue routes", () => {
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
  it("returns only permitted name matches with their reason", async () => {
    const api = Fastify();
    const row = {
      namespace: "lantern",
      version: "C",
      id: "lantern:spell:bless:2024",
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
        version: "A",
        id: "lantern:spell:bless:2024",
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
