import { afterEach, expect, test, vi } from "vitest";
import { characterAdapter } from "../characterAdapter";

afterEach(() => {
  vi.unstubAllGlobals();
});

function read(body: unknown, status = 200) {
  vi.stubGlobal("fetch", async () => Response.json(body, { status }));
  return characterAdapter.read(new AbortController().signal);
}

test.each([
  [404, "character_missing", "missing"],
  [404, "other", "unavailable"],
  [503, "unavailable", "unavailable"],
] as const)("01 · HTTP %i mit %s", async (status, detail, reason) => {
  await expect(read({ detail }, status)).rejects.toMatchObject({ reason });
});
