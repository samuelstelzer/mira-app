import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { personalProfile } from "@/app/profileAdapter";

const session = "a".repeat(64);
const saved = { displayName: "Sam", player: false, dungeonMaster: true };
const headers = { "X-Mira-Remaining-Ms": "10000" };
describe("profile adapter", () => {
  const expired = vi.fn();
  const source = personalProfile(session, expired);
  const read = () => source.read(new AbortController().signal);
  beforeEach(() => {
    expired.mockClear();
    localStorage.setItem("mira:access", session);
  });
  afterEach(() => {
    localStorage.clear();
    vi.unstubAllGlobals();
  });
  it("sends the session binding and returns only confirmed values", async () => {
    const fetch = vi.fn(async () => Response.json(saved, { headers }));
    vi.stubGlobal("fetch", fetch);
    await expect(read()).resolves.toEqual(saved);
    expect(fetch).toHaveBeenCalledWith(
      "/api/account-profile",
      expect.objectContaining({
        cache: "no-store",
        headers: { "X-Mira-Session": session },
      }),
    );
  });
  it.each([
    null,
    {},
    { ...saved, player: null },
    { ...saved, displayName: "" },
    { ...saved, id: "private" },
  ])("refuses malformed profile %#", async (body) => {
    vi.stubGlobal("fetch", async () => Response.json(body, { headers }));
    await expect(read()).rejects.toThrow();
    expect(expired).not.toHaveBeenCalled();
  });
  it("locks the view when authorization is lost", async () => {
    vi.stubGlobal("fetch", async () => new Response(null, { status: 401 }));
    await expect(read()).rejects.toThrow();
    expect(expired).toHaveBeenCalledOnce();
  });
  it("discards an old response without revoking a newer tab deadline", async () => {
    vi.stubGlobal("fetch", async () => {
      vi.spyOn(Date, "now").mockReturnValue(Date.now() + 20000);
      return Response.json(saved, { headers });
    });
    try {
      await expect(read()).rejects.toThrow();
      expect(expired).not.toHaveBeenCalled();
    } finally {
      vi.restoreAllMocks();
    }
  });
  it.each([
    ["mira:access", "jo"],
    ["mira:sign-out", "pending"],
  ])("discards a response after %s changes", async (key, value) => {
    vi.stubGlobal("fetch", async () => {
      localStorage.setItem(key, value);
      return Response.json(saved, { headers });
    });
    await expect(read()).rejects.toThrow();
  });
  it("blocks new reads once sign-out starts", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    localStorage.setItem("mira:sign-out", "pending");
    await expect(read()).rejects.toThrow();
    expect(fetch).not.toHaveBeenCalled();
  });
});
