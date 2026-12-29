import { describe, expect, it, vi } from "vitest";
import { accountProfileApi } from "../account-profile.ts";

const browser = "a".repeat(64);
const token = "b".repeat(64);
const session = "c".repeat(64);
const cookie =
  "__Host-mira-browser=" + browser + "; __Host-mira-session=" + token;
const headers = { cookie, "x-mira-session": session };
const url = "/api/account-profile";
const profile = { displayName: "Sam", player: false, dungeonMaster: false };

describe("account profile read", () => {
  it("binds the private response to both cookies and the original session", async () => {
    const read = vi.fn(async () => ({
      kind: "profile" as const,
      profile: { ...profile, email: "private" },
      remainingMs: 1200,
    }));
    const response = await accountProfileApi(read).inject({ url, headers });
    expect(read).toHaveBeenCalledWith({ browser, token, session });
    expect(response.statusCode).toBe(200);
    expect(response.headers["cache-control"]).toBe("no-store");
    expect(response.headers["x-mira-remaining-ms"]).toBe("1200");
    expect(response.json()).toEqual(profile);
  });
  it.each([
    {},
    { cookie },
    { ...headers, "x-mira-session": "bad" },
    { ...headers, cookie: "__Host-mira-session=" + token },
    { ...headers, cookie: "__Host-mira-browser=" + browser },
  ])("rejects incomplete binding %#", async (input) => {
    const read = vi.fn();
    const response = await accountProfileApi(read).inject({
      url,
      headers: input,
    });
    expect(response.statusCode).toBe(401);
    expect(read).not.toHaveBeenCalled();
  });
  it.each(["sam", "unknown"])(
    "rejects explicit target %s without disclosure",
    async (target) => {
      const api = accountProfileApi(async () => ({
        kind: "profile",
        profile,
        remainingMs: 1200,
      }));
      for (const request of [
        { url: url + "?account=" + target, headers },
        { url, headers: { ...headers, "x-mira-account": target } },
      ]) {
        const response = await api.inject(request);
        expect(response.statusCode).toBe(404);
        expect(response.json()).toEqual({ code: "not_found" });
        expect(response.headers["x-mira-remaining-ms"]).toBeUndefined();
      }
    },
  );
  it("checks again after a failed read and refuses a revoked session", async () => {
    const read = vi
      .fn()
      .mockRejectedValueOnce(Error("private"))
      .mockResolvedValueOnce({ kind: "unauthorized" });
    const api = accountProfileApi(read);
    const result = await api.inject({ url, headers });
    expect(result.statusCode).toBe(503);
    expect(result.json()).toEqual({ code: "profile_unavailable" });
    expect((await api.inject({ url, headers })).statusCode).toBe(401);
  });
});
