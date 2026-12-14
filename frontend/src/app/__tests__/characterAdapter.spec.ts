import { afterEach, expect, test, vi } from "vitest";
import { characterAdapter } from "@/app/characterAdapter";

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

const character = { name: "Mira Thalwind", level: 5, maxHitPoints: 42 };

test.each([{}, { currentHitPoints: "31" }])(
  "T05b · Fehlende oder ungültige aktuelle TP sind ein Vertragsfehler (%j)",
  async (fields) => {
    await expect(read({ ...character, ...fields })).rejects.toMatchObject({
      reason: "contract",
    });
  },
);

test.each([null, 0, 31])(
  "T05b · %s bleibt unverändert",
  async (currentHitPoints) => {
    const response = { ...character, currentHitPoints };
    await expect(read(response)).resolves.toEqual(response);
  },
);

test("T13 · Ungültiges JSON ist ein Vertragsfehler", async () => {
  vi.stubGlobal("fetch", async () => new Response("{"));
  await expect(
    characterAdapter.read(new AbortController().signal),
  ).rejects.toMatchObject({ reason: "contract" });
});
