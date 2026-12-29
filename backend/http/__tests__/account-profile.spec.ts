import { describe, expect, it, vi } from "vitest";
import { accountProfileApi } from "../account-profile.ts";

const browser = "a".repeat(64);
const token = "b".repeat(64);
const session = "c".repeat(64);
const cookie =
  "__Host-mira-browser=" + browser + "; __Host-mira-session=" + token;
const headers = { cookie, "x-mira-session": session };
const url = "/api/account-profile";
const origin = "https://mira.test";
const metadata = { owner: "d".repeat(64), draftKey: "e".repeat(64) };
const version = "f".repeat(64);
const profile = { displayName: "Sam", player: false, dungeonMaster: false };

describe("account profile read", () => {
  it.each(["applied", "missing"] as const)(
    "returns the %s receipt with the current profile",
    async (receipt) => {
      const operation = crypto.randomUUID();
      const read = vi.fn(async () => ({
        kind: "profile" as const,
        ...metadata,
        receipt,
        profile: { ...profile, version },
        remainingMs: 1200,
      }));
      const response = await accountProfileApi(read, origin).inject({
        url,
        headers: { ...headers, "x-mira-operation": operation },
      });
      expect(read).toHaveBeenCalledWith({ browser, token, session, operation });
      expect(response.headers["x-mira-receipt"]).toBe(receipt);
      expect(response.json()).toEqual(profile);
    },
  );
  it("rejects an invalid operation without reading a profile", async () => {
    const read = vi.fn();
    const response = await accountProfileApi(read, origin).inject({
      url,
      headers: { ...headers, "x-mira-operation": "bad" },
    });
    expect(response.statusCode).toBe(404);
    expect(read).not.toHaveBeenCalled();
  });
  it("binds the private response to both cookies and the original session", async () => {
    const read = vi.fn(async () => ({
      kind: "profile" as const,
      ...metadata,
      profile: { ...profile, version, email: "private" },
      remainingMs: 1200,
    }));
    const response = await accountProfileApi(read, origin).inject({
      url,
      headers,
    });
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
    const response = await accountProfileApi(read, origin).inject({
      url,
      headers: input,
    });
    expect(response.statusCode).toBe(401);
    expect(read).not.toHaveBeenCalled();
  });
  it.each(["sam", "unknown"])(
    "rejects explicit target %s without disclosure",
    async (target) => {
      const api = accountProfileApi(
        async () => ({
          kind: "profile",
          ...metadata,
          profile: { ...profile, version },
          remainingMs: 1200,
        }),
        origin,
      );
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
    const api = accountProfileApi(read, origin);
    const result = await api.inject({ url, headers });
    expect(result.statusCode).toBe(503);
    expect(result.json()).toEqual({ code: "profile_unavailable" });
    expect((await api.inject({ url, headers })).statusCode).toBe(401);
  });
});
describe("account profile write", () => {
  const edit = {
    ...profile,
    player: true,
    operation: crypto.randomUUID(),
    owner: metadata.owner,
    version,
  };
  const post = {
    method: "POST" as const,
    url,
    headers: { ...headers, origin, "x-mira-request": "change-profile" },
    payload: edit,
  };
  it.each([{ origin: "null" }, { "x-mira-request": "activity" }])(
    "rejects forged changes %#",
    async (change) => {
      const save = vi.fn();
      const response = await accountProfileApi(save, origin).inject({
        ...post,
        headers: { ...post.headers, ...change },
      });
      expect(response.statusCode).toBe(403);
      expect(save).not.toHaveBeenCalled();
    },
  );
  it.each(["email", "permission", "role", "admin"])(
    "rejects extra field %s",
    async (field) => {
      const save = vi.fn();
      const response = await accountProfileApi(save, origin).inject({
        ...post,
        payload: { ...edit, [field]: true },
      });
      expect(response.statusCode).toBe(400);
      expect(save).not.toHaveBeenCalled();
    },
  );
  it.each([{ player: "admin" }, { dungeonMaster: 1 }, { player: null }])(
    "identifies invalid role values %# without saving",
    async (roles) => {
      const save = vi.fn();
      const response = await accountProfileApi(save, origin).inject({
        ...post,
        payload: { ...edit, ...roles },
      });
      expect(response.statusCode).toBe(422);
      expect(response.json()).toEqual({ code: "invalid_roles" });
      expect(save).not.toHaveBeenCalled();
    },
  );
  it("distinguishes confirmed failure from ambiguous commit", async () => {
    const save = vi
      .fn()
      .mockResolvedValueOnce({ kind: "unavailable" })
      .mockRejectedValueOnce(Error());
    const api = accountProfileApi(save, origin);
    expect((await api.inject(post)).json()).toEqual({
      code: "profile_unavailable",
    });
    expect((await api.inject(post)).json()).toEqual({ code: "unconfirmed" });
    expect(save).toHaveBeenCalledWith({ browser, token, session, edit });
  });
});
