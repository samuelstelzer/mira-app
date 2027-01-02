import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import {
  hasCreation,
  saveCharacter,
  reconcileCharacter,
} from "@/app/characterAdapter";
import { sessionAdapter } from "@/app/sessionAdapter";
describe("saveCharacter", () => {
  const session = "a".repeat(64),
    reference = "b".repeat(64);
  const key = () => "c".repeat(64);
  const input = {
    name: "Nera",
    recordedMaximum: 97,
    language: "Gnomisch",
    baseAbilities: { dexterity: 16 },
    ruleSet: "core:rule-set:standard:2024",
    version: "C",
  };
  const request = vi.fn<typeof fetch>();
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem("mira:access", session);
    vi.stubGlobal("navigator", {
      onLine: true,
      locks: {
        request: (_key: string, _options: unknown, run: () => unknown) => run(),
      },
    });
    vi.stubGlobal("fetch", request.mockReset());
  });
  afterEach(() => {
    localStorage.clear();
    vi.unstubAllGlobals();
  });
  it.each([
    [400, "invalid_request", "invalid"],
    [409, "character_exists", "conflict"],
    [422, "rules_unavailable", "rules"],
    [401, "session_changed", "expired"],
  ] as const)(
    "releases the request after a confirmed %i",
    async (status, code, result) => {
      request.mockResolvedValue(Response.json({ code }, { status }));
      expect(await saveCharacter(session, input, key)).toBe(result);
      expect(hasCreation(session)).toBe(false);
    },
  );
  it("stores the same operation before sending and clears it on confirmation", async () => {
    request.mockImplementation(async (_, init) => {
      expect(hasCreation(session)).toBe(true);
      expect(JSON.stringify(localStorage)).not.toContain("Nera");
      return Response.json({ reference });
    });
    expect(await saveCharacter(session, input, key)).toEqual({ reference });
    expect(hasCreation(session)).toBe(false);
  });
  it.each([200, 503, 409])(
    "blocks further creation after an ambiguous %i",
    async (status) => {
      request.mockResolvedValue(
        Response.json({ code: "unrelated" }, { status }),
      );
      expect(await saveCharacter(session, input, key)).toBe("unknown");
      // A competing tab follows the shared marker until the sender clears it.
      expect(await saveCharacter(session, input, key)).toBe("pending");
      expect(request).toHaveBeenCalledTimes(1);
      expect(sessionAdapter.exit.hasWork(session)).toBe(true);
    },
  );
  it.each([true, false])(
    "checks the original operation before retrying an absent request (%s)",
    async (absent) => {
      request.mockRejectedValueOnce(new TypeError("lost"));
      expect(await saveCharacter(session, input, key)).toBe("unknown");
      const verify = vi.fn(async () => session);
      request.mockResolvedValueOnce(
        new Response(null, {
          status: 204,
          headers: { "X-Mira-Remaining-Ms": "60000" },
        }),
      );
      if (absent)
        request.mockResolvedValueOnce(
          Response.json({ code: "creation_absent" }, { status: 404 }),
        );
      request.mockResolvedValueOnce(Response.json({ reference }));
      const result = await reconcileCharacter(
        session,
        verify,
        new AbortController().signal,
        key,
      );
      expect(result).toEqual({ reference });
      expect(verify).toHaveBeenCalledOnce();
      expect(request).toHaveBeenCalledTimes(absent ? 4 : 3);
      const original = request.mock.calls[0]?.[1]?.body;
      expect(request.mock.calls[2]?.[1]?.body).toBe(original);
      if (absent) expect(request.mock.calls[3]?.[1]?.body).toBe(original);
      expect(hasCreation(session)).toBe(false);
    },
  );
  it("checks the original receipt without replay after a peer clears the request", async () => {
    request.mockRejectedValueOnce(new TypeError("lost"));
    await saveCharacter(session, input, key);
    const original = String(request.mock.calls[0]?.[1]?.body);
    const sealed = String(
      localStorage.getItem("mira:personal:" + session + ":entry:creation"),
    );
    localStorage.removeItem("mira:personal:" + session + ":entry:creation");
    request.mockResolvedValueOnce(
      new Response(null, {
        status: 204,
        headers: { "X-Mira-Remaining-Ms": "60000" },
      }),
    );
    request.mockResolvedValueOnce(
      Response.json({ code: "creation_absent" }, { status: 404 }),
    );
    expect(
      await reconcileCharacter(
        session,
        async () => session,
        new AbortController().signal,
        key,
        sealed,
      ),
    ).toBe("unknown");
    expect(request).toHaveBeenCalledTimes(3);
    expect(request.mock.calls[2]?.[1]?.body).toBe(original);
  });
  it("does not retry after sign-out during the outcome check", async () => {
    request.mockRejectedValueOnce(new TypeError("lost"));
    await saveCharacter(session, input, key);
    request.mockResolvedValueOnce(
      new Response(null, {
        status: 204,
        headers: { "X-Mira-Remaining-Ms": "60000" },
      }),
    );
    request.mockImplementationOnce(async () => {
      sessionAdapter.exit.lock(session);
      return Response.json({ code: "creation_absent" }, { status: 404 });
    });
    expect(
      await reconcileCharacter(
        session,
        async () => session,
        new AbortController().signal,
        key,
      ),
    ).toBe("unknown");
    expect(request).toHaveBeenCalledTimes(3);
    expect(hasCreation(session)).toBe(true);
  });
  it("opens no sealed input and makes no sheet request if account verification fails", async () => {
    request.mockRejectedValueOnce(new TypeError("lost"));
    await saveCharacter(session, input, key);
    const secret = vi.fn(key);
    expect(
      await reconcileCharacter(
        session,
        async () => false,
        new AbortController().signal,
        secret,
      ),
    ).toBe("expired");
    expect(secret).not.toHaveBeenCalled();
    expect(request).toHaveBeenCalledTimes(1);
  });
  it("does not send an unreadable reservation after a fresh account read", async () => {
    request.mockRejectedValueOnce(new TypeError("lost"));
    await saveCharacter(session, input, key);
    request.mockResolvedValueOnce(
      new Response(null, {
        status: 204,
        headers: { "X-Mira-Remaining-Ms": "60000" },
      }),
    );
    expect(
      await reconcileCharacter(
        session,
        async () => session,
        new AbortController().signal,
        () => "d".repeat(64),
      ),
    ).toBe("unknown");
    expect(request).toHaveBeenCalledTimes(2);
    expect(hasCreation(session)).toBe(true);
  });
  it("ignores confirmation after sign-out starts", async () => {
    request.mockImplementation(async () => {
      sessionAdapter.exit.lock(session);
      return Response.json({ reference });
    });
    expect(await saveCharacter(session, input, key)).toBe("unknown");
    expect(hasCreation(session)).toBe(true);
  });
});
