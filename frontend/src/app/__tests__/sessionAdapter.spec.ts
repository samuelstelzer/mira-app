import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { sessionAdapter } from "@/app/sessionAdapter";

describe("sessionAdapter", () => {
  const request = vi.fn<typeof fetch>();
  const submit = () =>
    sessionAdapter.signIn("Sam+tag@EXAMPLE.test", " Straße e\u0301 ");
  beforeEach(() => {
    request.mockReset();
    vi.stubGlobal("fetch", request);
    vi.stubGlobal("navigator", {
      locks: {
        request: (
          _key: string,
          _options: LockOptions,
          run: () => Promise<unknown>,
        ) => run(),
      },
    });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });
  describe("registration", () => {
    it.each([
      [202, { accepted: true }, "accepted"],
      [400, { code: "invalid_request" }, "invalid"],
      [503, { code: "unavailable" }, "unavailable"],
      [202, { accepted: true, eligible: true }, "uncertain"],
      [500, {}, "uncertain"],
    ] as const)("maps %i and its body", async (status, body, result) => {
      request.mockResolvedValueOnce(Response.json(body, { status }));
      expect(await sessionAdapter.requestLink("Sam@example.test", "en")).toBe(
        result,
      );
      expect(request).toHaveBeenCalledWith(
        "/api/registration-links",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({ email: "Sam@example.test", language: "en" }),
          cache: "no-store",
          redirect: "error",
          mode: "same-origin",
        }),
      );
    });
    it("keeps a lost result uncertain", async () => {
      request.mockRejectedValueOnce(Error());
      expect(await sessionAdapter.requestLink("Sam@example.test", "en")).toBe(
        "uncertain",
      );
    });
  });
  describe("given an active session in another tab", () => {
    beforeEach(() => {
      request.mockResolvedValueOnce(Response.json({ authenticated: true }));
    });
    it("rechecks without submitting any credentials", async () => {
      await expect(submit()).resolves.toEqual("verify");
      expect(request).toHaveBeenCalledTimes(1);
      expect(request).toHaveBeenCalledWith(
        "/api/session",
        expect.objectContaining({ cache: "no-store" }),
      );
      expect(request.mock.calls[0]?.[1]?.body).toBeUndefined();
    });
  });
  describe("given a signed-out browser", () => {
    beforeEach(() => {
      request.mockResolvedValueOnce(Response.json({ authenticated: false }));
    });
    it("only sends the full credentials to the protected endpoint in the POST body", async () => {
      request.mockResolvedValueOnce(Response.json({ authenticated: true }));
      await expect(submit()).resolves.toEqual("verify");
      expect(request).toHaveBeenNthCalledWith(
        2,
        "/api/session",
        expect.objectContaining({
          method: "POST",
          cache: "no-store",
          redirect: "error",
          headers: {
            "Content-Type": "application/json",
            "X-Mira-Request": "sign-in",
          },
          body: JSON.stringify({
            email: "Sam+tag@EXAMPLE.test",
            password: " Straße e\u0301 ",
          }),
        }),
      );
    });
    it.each([
      [401, { code: "invalid_credentials" }, "invalid"],
      [
        429,
        { code: "paused", retryAfterSeconds: 63 },
        { retryAfterSeconds: 63 },
      ],
      [409, { code: "session_changed" }, "verify"],
    ] as const)(
      "maps HTTP %i with matching payload",
      async (status, body, outcome) => {
        request.mockResolvedValueOnce(Response.json(body, { status }));
        await expect(submit()).resolves.toEqual(outcome);
      },
    );
    it.each([
      [429, { code: "paused", retryAfterSeconds: -1 }],
      [401, { code: "unavailable" }],
      [503, { code: "invalid_credentials" }],
      [200, { authenticated: false }],
    ] as const)(
      "rejects an inconsistent HTTP %i result",
      async (status, body) => {
        request.mockResolvedValueOnce(Response.json(body, { status }));
        await expect(submit()).rejects.toThrow();
      },
    );
  });
  it.each([
    [503, { authenticated: true }],
    [200, { authenticated: "yes" }],
    [200, {}],
  ] as const)(
    "rejects an unconfirmed session with HTTP %i",
    async (status, body) => {
      request.mockResolvedValueOnce(Response.json(body, { status }));
      await expect(
        sessionAdapter.read(new AbortController().signal),
      ).rejects.toThrow();
    },
  );
});
