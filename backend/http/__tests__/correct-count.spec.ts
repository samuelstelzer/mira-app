import Fastify from "fastify";
import { describe, it, expect } from "vitest";
import { countApi } from "../correct-count.ts";
describe("countApi", () => {
  const ref = "a".repeat(64);
  const id = "00000000-0000-4000-8000-000000000001";
  const origin = "https://example.test";
  it.each([
    [0, 200],
    [2, 200],
    [-1, 400],
    [2147483648, 400],
    [1.3, 400],
    ["2", 400],
  ] as const)("checks the submitted total %s", async (total, status) => {
    const api = Fastify();
    countApi(api, origin, async () => "saved");
    try {
      const response = await api.inject({
        method: "POST",
        url: "/api/character/count",
        headers: {
          origin,
          "x-mira-request": "correct-count",
          "x-mira-session": ref,
          "x-mira-character": ref,
          cookie: "__Host-mira-browser=" + ref + "; __Host-mira-session=" + ref,
        },
        payload: { operation: id, item: id, basis: ref, total },
      });
      expect(response.statusCode).toBe(status);
      expect(response.json()).toEqual(
        status === 200 ? { outcome: "saved" } : { code: "invalid_request" },
      );
    } finally {
      await api.close();
    }
  });
});
