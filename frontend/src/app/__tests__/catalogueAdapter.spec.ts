import { afterEach, describe, it, expect, vi } from "vitest";
import { catalogueAdapter } from "@/app/catalogueAdapter";
describe("catalogueAdapter", () => {
  afterEach(() => vi.unstubAllGlobals());
  const signal = new AbortController().signal;
  const entry = { id: "opaque", de: null, en: "Beacon" };
  it("retains the English-only name and targets the requested kind", async () => {
    const fetch = vi.fn(async () => Response.json([entry]));
    vi.stubGlobal("fetch", fetch);
    expect(await catalogueAdapter.read("spell", signal)).toEqual({
      kind: "entries",
      entries: [entry],
    });
    expect(fetch).toHaveBeenCalledWith("/api/catalogue/spell", {
      signal,
      cache: "no-store",
    });
  });
  it.each([
    [entry, entry],
    [{ ...entry, en: null }],
    [{ ...entry, character: "private" }],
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
  it("maps a failed request separately", async () => {
    vi.stubGlobal("fetch", async () => new Response(null, { status: 503 }));
    await expect(
      catalogueAdapter.read(undefined, signal),
    ).rejects.toMatchObject({ reason: "network" });
  });
});
