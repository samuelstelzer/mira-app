import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { SessionCleanupError } from "@/features/auth";
import {
  createSessionAdapter,
  sessionAdapter,
  recordActivity,
  entryWarning,
} from "@/app/sessionAdapter";

describe("sessionAdapter", () => {
  const request = vi.fn<typeof fetch>();
  const submit = () =>
    sessionAdapter.signIn("Sam+tag@EXAMPLE.test", " Straße e\u0301 ");
  beforeEach(() => {
    localStorage.clear();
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
    localStorage.clear();
    vi.unstubAllGlobals();
  });
  describe("given an unfinished character in another tab", () => {
    const old = "a".repeat(64),
      current = "b".repeat(64);
    async function replace(returnFrom: string | null) {
      request.mockResolvedValueOnce(
        Response.json({
          authenticated: true,
          signOutId: current,
          remainingMs: 10000,
          returnFrom,
        }),
      );
      await sessionAdapter.read(new AbortController().signal);
    }
    beforeEach(() => localStorage.setItem("mira:access", old));
    it("refuses a stale sign-out after a peer has resumed the draft", async () => {
      entryWarning().update(old, true);
      await replace(old);
      expect(sessionAdapter.exit.lock(old)).toBe("stale");
      expect(sessionAdapter.exit.pending()).toBeNull();
      expect(sessionAdapter.exit.hasWork(current)).toBe(true);
    });
    it("moves a draft marker without requiring another storage slot", async () => {
      entryWarning().update(old, true);
      const store = localStorage.setItem.bind(localStorage);
      const write = vi
        .spyOn(Storage.prototype, "setItem")
        .mockImplementation((key, value) => {
          if (
            key.startsWith("mira:personal:" + current) &&
            sessionAdapter.exit.hasWork(old)
          )
            throw new DOMException("Full", "QuotaExceededError");
          store(key, value);
        });
      try {
        await replace(old);
        expect(sessionAdapter.exit.hasWork(current)).toBe(true);
      } finally {
        write.mockRestore();
      }
    });
    it("carries warnings across a verified return until each tab discards its draft", async () => {
      const first = entryWarning(),
        second = entryWarning();
      first.update(old, false);
      expect(sessionAdapter.exit.hasWork(old)).toBe(false);
      first.update(old, true);
      second.update(old, true);
      await replace(old);
      first.clear();
      expect(sessionAdapter.exit.hasWork(current)).toBe(true);
      second.clear();
      expect(sessionAdapter.exit.hasWork(current)).toBe(false);
    });
    it("drops previous warnings on account change and rejects late input", async () => {
      const tab = entryWarning();
      tab.update(old, true);
      await replace(null);
      expect(() => tab.update(old, true)).toThrow();
      expect(sessionAdapter.exit.hasWork(current)).toBe(false);
      expect(sessionAdapter.exit.hasWork(old)).toBe(false);
    });
  });
  describe("protected count drafts", () => {
    const previous = "a".repeat(64);
    const session = "b".repeat(64);
    const key = (id: string) => "mira:personal:" + id + ":counts:sheet:potion";
    beforeEach(() => {
      localStorage.setItem("mira:access", previous);
      localStorage.setItem(key(previous), "sealed:draft");
    });
    it("keeps sealed work locked until sign-in when both cookies expired", async () => {
      const other = "mira:personal:" + previous + ":entry:peer";
      localStorage.setItem(other, "unsent");
      request.mockResolvedValueOnce(Response.json({ authenticated: false }));
      expect(await sessionAdapter.read(new AbortController().signal)).toBe(
        false,
      );
      expect(localStorage.getItem(key(previous))).toBe("sealed:draft");
      expect(localStorage.getItem(other)).toBeNull();
      expect(localStorage.getItem("mira:access")).toBe(previous);
    });
    it.each([previous, null, "c".repeat(64)])(
      "preserves work only for a verified timeout return %#",
      async (returnFrom) => {
        request.mockResolvedValueOnce(
          Response.json({
            authenticated: true,
            signOutId: session,
            remainingMs: 14400000,
            returnFrom,
          }),
        );
        await sessionAdapter.read(new AbortController().signal);
        expect(localStorage.getItem(key(previous))).toBeNull();
        expect(localStorage.getItem(key(session))).toBe(
          returnFrom === previous ? "sealed:draft" : null,
        );
      },
    );
    it("clears only the revoked destination on an activity denial", async () => {
      const other = "mira:personal:" + previous + ":counts:other:potion";
      localStorage.setItem(other, "keep");
      request.mockResolvedValueOnce(
        Response.json({ code: "character_missing" }, { status: 404 }),
      );
      await expect(recordActivity(previous, "sheet")).resolves.toBe("denied");
      expect(localStorage.getItem(key(previous))).toBeNull();
      expect(localStorage.getItem(other)).toBe("keep");
    });
  });
  describe("activity", () => {
    const id = "a".repeat(64);
    beforeEach(() => localStorage.setItem("mira:access", id));
    it("rechecks a denial which predates the first draft without recording activity twice", async () => {
      const target = "d".repeat(64);
      const key = "mira:personal:" + id + ":damage:" + target + ":tab";
      request.mockImplementationOnce(async () => {
        localStorage.setItem(key, crypto.randomUUID() + ":new");
        return Response.json({ code: "character_missing" }, { status: 404 });
      });
      await expect(recordActivity(id, target)).resolves.toBe("recheck");
      expect(localStorage.getItem(key)).toBeTruthy();
      expect(request).toHaveBeenCalledTimes(1);
    });
    it("never sends an event from an older tab", async () => {
      await expect(recordActivity("b".repeat(64))).resolves.toBe("expired");
      expect(request).not.toHaveBeenCalled();
    });
    it.each(["", "0", "14400001", "1.5"])(
      "does not extend access with invalid remaining time %s",
      async (remaining) => {
        request.mockResolvedValueOnce(
          new Response(null, {
            status: 204,
            headers: { "X-Mira-Remaining-Ms": remaining },
          }),
        );
        await expect(recordActivity(id)).rejects.toThrow();
      },
    );
    it("discards confirmation after an account switch", async () => {
      request.mockImplementationOnce(async () => {
        localStorage.setItem("mira:access", "b".repeat(64));
        return new Response(null, {
          status: 204,
          headers: { "X-Mira-Remaining-Ms": "14400000" },
        });
      });
      await expect(recordActivity(id)).resolves.toBe("expired");
    });
  });
  describe("registration preview", () => {
    const fields = { displayName: " Ada ", password: " PhrasE  " };
    it("only sends the bound reference and fields to the completion endpoint", async () => {
      request.mockResolvedValueOnce(Response.json({ kind: "created" }));
      expect(await sessionAdapter.complete("sample", fields)).toEqual({
        kind: "created",
      });
      expect(request).toHaveBeenCalledWith(
        "/api/registration/complete",
        expect.objectContaining({
          body: JSON.stringify({ reference: "sample", ...fields }),
          headers: expect.objectContaining({
            "X-Mira-Request": "complete-registration",
          }),
        }),
      );
    });
    it.each([
      { kind: "signed-in", token: "leak" },
      { kind: "checked" },
      { kind: "preview" },
    ])("treats unexpected completion %# as uncertain", async (payload) => {
      request.mockResolvedValueOnce(Response.json(payload));
      await expect(sessionAdapter.complete("sample", fields)).rejects.toThrow();
    });
    it("keeps all submitted characters and never sends an address", async () => {
      request.mockResolvedValueOnce(Response.json({ kind: "checked" }));
      expect(await sessionAdapter.preview({ token: "sample" }, fields)).toEqual(
        { kind: "checked" },
      );
      expect(request).toHaveBeenCalledWith(
        "/api/registration",
        expect.objectContaining({
          cache: "no-store",
          redirect: "error",
          mode: "same-origin",
          body: JSON.stringify({ token: "sample", ...fields }),
        }),
      );
    });
    it.each([
      { kind: "invalid", email: "leak" },
      { kind: "checked" },
      { kind: "preview", email: "test" },
      { kind: "errors", passwordError: "unknown" },
    ])("rejects inconsistent previews %#", async (payload) => {
      request.mockResolvedValueOnce(Response.json(payload));
      await expect(
        sessionAdapter.preview({ reference: "sample" }),
      ).rejects.toThrow();
    });
    it("prevents checks under the shared lock", async () => {
      sessionAdapter.exit.lock("a".repeat(64));
      await expect(
        sessionAdapter.preview({ token: "sample" }, fields),
      ).rejects.toThrow();
      expect(request).not.toHaveBeenCalled();
    });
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
      request.mockResolvedValueOnce(
        Response.json({
          authenticated: true,
          signOutId: "a".repeat(64),
          remainingMs: 10000,
          returnFrom: null,
        }),
      );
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
  describe("given personal data from a previous session", () => {
    const previous = "a".repeat(64);
    const next = "b".repeat(64);
    const prefix = "mira:personal:" + previous + ":";
    const checked = vi.fn();
    const adapter = createSessionAdapter(checked);
    const read = () => adapter.read(new AbortController().signal);
    const session = (signOutId: string) =>
      Response.json({
        authenticated: true,
        signOutId,
        remainingMs: 10000,
        returnFrom: null,
      });
    beforeEach(() => {
      checked.mockClear();
      localStorage.setItem("mira:access", previous);
      localStorage.setItem(prefix + "draft", "protected");
    });
    it("keeps a submitted correction but drops ordinary drafts after cookie loss", async () => {
      const key = prefix + "correction:" + "c".repeat(64) + ":tab";
      const token = "a".repeat(36) + ":";
      localStorage.setItem(key, token + "!sealed");
      localStorage.setItem(key + "2", token + "sealed");
      request.mockResolvedValueOnce(
        Response.json(
          { authenticated: false },
          { headers: { "X-Mira-Creation-Pending": "1" } },
        ),
      );
      expect(await read()).toBe(false);
      expect(localStorage.getItem(key)).toBe(token + "!sealed");
      expect(localStorage.getItem(key + "2")).toBeNull();
      expect(localStorage.getItem("mira:access")).toBe(previous);
    });
    it.each([true, false])(
      "handles the previous session before rejected credentials (timeout %s)",
      async (expired) => {
        request
          .mockResolvedValueOnce(
            Response.json(
              { authenticated: false },
              {
                headers: expired ? { "X-Mira-Expired": previous } : {},
              },
            ),
          )
          .mockImplementationOnce(async () => {
            expect(localStorage.getItem(prefix + "draft")).toBe(
              expired ? "protected" : null,
            );
            expect(checked).toHaveBeenCalledWith(
              false,
              undefined,
              expired ? previous : undefined,
              undefined,
              previous,
            );
            return Response.json(
              { code: "invalid_credentials" },
              { status: 401 },
            );
          });
        await expect(adapter.signIn("Sam@example.test", "wrong")).resolves.toBe(
          "invalid",
        );
        expect(localStorage.getItem("mira:access")).toBe(
          expired ? previous : null,
        );
      },
    );
    it("blocks credentials if revocation cleanup fails during preflight", async () => {
      vi.stubGlobal("caches", {
        keys: async () => {
          throw Error("offline");
        },
      });
      request.mockResolvedValueOnce(Response.json({ authenticated: false }));
      await expect(adapter.signIn("Jo@example.test", "wrong")).rejects.toThrow(
        SessionCleanupError,
      );
      expect(request).toHaveBeenCalledTimes(1);
      expect(localStorage.getItem(prefix + "draft")).toBeNull();
    });
    it("protects the old session before cache enumeration settles", async () => {
      const keys = vi.fn().mockRejectedValue(Error("Cache unavailable"));
      vi.stubGlobal("caches", { keys });
      request.mockResolvedValueOnce(Response.json({ authenticated: false }));
      await expect(read()).rejects.toThrow(SessionCleanupError);
      expect(checked).toHaveBeenCalledBefore(keys);
      expect(checked).toHaveBeenCalledWith(
        false,
        undefined,
        undefined,
        undefined,
        previous,
      );
      expect(localStorage.getItem(prefix + "draft")).toBeNull();
      expect(localStorage.getItem("mira:access")).toBe(previous);
    });
    it("withholds the next account until a retry clears the previous cache", async () => {
      const remove = vi.fn().mockRejectedValueOnce(Error("Delete failed"));
      vi.stubGlobal("caches", {
        keys: async () => [prefix + "responses"],
        delete: remove,
      });
      request.mockResolvedValueOnce(session(next));
      await expect(read()).rejects.toThrow(SessionCleanupError);
      expect(checked.mock.calls.map(([id]) => id)).toEqual([false]);
      expect(localStorage.getItem("mira:access")).toBe(previous);
      remove.mockResolvedValueOnce(true);
      request.mockResolvedValueOnce(session(next));
      await expect(read()).resolves.toBe(next);
      expect(remove).toHaveBeenCalledTimes(2);
      expect(localStorage.getItem("mira:access")).toBe(next);
      expect(checked.mock.calls.at(-1)?.[0]).toBe(next);
    });
    it("keeps an authorized session intact when cache storage is unavailable", async () => {
      vi.stubGlobal("caches", {
        keys: async () => {
          throw Error("Cache unavailable");
        },
      });
      request.mockResolvedValueOnce(session(previous));
      await expect(read()).resolves.toBe(previous);
      expect(checked.mock.calls.map(([id]) => id)).toEqual([previous]);
      expect(localStorage.getItem(prefix + "draft")).toBe("protected");
    });
  });
  describe("given a peer signing out during a session check", () => {
    const id = "a".repeat(64);
    let resolve: (r: Response) => void;
    beforeEach(async () => {
      request.mockResolvedValueOnce(
        Response.json({
          authenticated: true,
          signOutId: id,
          remainingMs: 10000,
          returnFrom: null,
        }),
      );
      await sessionAdapter.read(new AbortController().signal);
      request.mockReturnValueOnce(
        new Promise<Response>((done) => {
          resolve = done;
        }),
      );
    });
    async function signOut() {
      sessionAdapter.exit.lock(id);
      request.mockResolvedValueOnce(new Response(null, { status: 204 }));
      await sessionAdapter.exit.finish(id);
    }
    it("does not restore even the reserved slot on a late authenticated read", async () => {
      const stale = sessionAdapter.read(new AbortController().signal);
      await signOut();
      resolve(
        Response.json({
          authenticated: true,
          signOutId: id,
          remainingMs: 10000,
          returnFrom: null,
        }),
      );
      await expect(stale).rejects.toThrow();
      expect(localStorage.length).toBe(0);
    });
    it("discards a delayed sign-in preflight even after a peer has cleared its lock", async () => {
      const stale = submit();
      await signOut();
      resolve(Response.json({ authenticated: false }));
      await expect(stale).rejects.toThrow();
      expect(
        request.mock.calls.some(([, init]) => init?.method === "POST"),
      ).toBe(false);
    });
  });
  describe("given an unconfirmed sign-out", () => {
    const id = "a".repeat(64);
    beforeEach(() => {
      localStorage.setItem("mira:personal:" + id + ":draft:peer", "protected");
      sessionAdapter.exit.lock(id);
    });
    it("ignores an old reply after a different sign-out took over", async () => {
      let reply!: (response: Response) => void;
      request.mockReturnValueOnce(
        new Promise<Response>((resolve) => {
          reply = resolve;
        }),
      );
      const old = sessionAdapter.exit.finish(id);
      request.mockResolvedValueOnce(new Response(null, { status: 204 }));
      await sessionAdapter.exit.finish(id);
      sessionAdapter.exit.lock("b".repeat(64));
      reply(new Response(null, { status: 204 }));
      await expect(old).resolves.toBe(false);
      expect(sessionAdapter.exit.pending()).toBe("b".repeat(64));
    });
    it("does not send a registration request from a stale tab while locked", async () => {
      await expect(
        sessionAdapter.requestLink("Sam@example.test", "de"),
      ).resolves.toBe("unavailable");
      expect(request).not.toHaveBeenCalled();
    });
    it("blocks both session restoration and credential submission", async () => {
      await expect(
        sessionAdapter.read(new AbortController().signal),
      ).rejects.toThrow();
      await expect(submit()).rejects.toThrow();
      expect(request).not.toHaveBeenCalled();
    });
    it("keeps inputs locked on an unexpected response and clears only this session on confirmation", async () => {
      localStorage.setItem("mira:preference", "dark");
      request.mockResolvedValueOnce(Response.json({ authenticated: false }));
      await expect(sessionAdapter.exit.finish(id)).rejects.toThrow();
      expect(sessionAdapter.exit.pending()).toBe(id);
      expect(sessionAdapter.exit.hasWork(id)).toBe(true);
      request.mockResolvedValueOnce(new Response(null, { status: 204 }));
      await sessionAdapter.exit.finish(id);
      expect(sessionAdapter.exit.pending()).toBeNull();
      expect(sessionAdapter.exit.hasWork(id)).toBe(false);
      expect(localStorage.getItem("mira:preference")).toBe("dark");
      expect(request).toHaveBeenLastCalledWith(
        "/api/session",
        expect.objectContaining({
          method: "DELETE",
          headers: { "X-Mira-Request": "sign-out", "X-Mira-Sign-Out": id },
        }),
      );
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
    [200, { authenticated: true }],
    [200, { authenticated: true, signOutId: "bad" }],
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
