import { it, expect, describe } from "vitest";
import Fastify from "fastify";
import { registerCatalogue } from "../catalogue.ts";

describe("catalogue routes", () => {
  it.each(["/api/catalogue", "/api/catalogue/spell", "/api/catalogue/class"])(
    "hides private errors at %s",
    async (url) => {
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
    },
  );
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
