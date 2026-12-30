import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { SessionCleanupError } from "@/features/auth";
import {
  createSessionAdapter,
  sessionAdapter,
  recordActivity,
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
  describe("password change", () => {
    const id = "a".repeat(64);
    const submitChange = () =>
      sessionAdapter.changePassword(
        id,
        "current ",
        "New choice ",
        new AbortController().signal,
      );
    beforeEach(() => localStorage.setItem("mira:access", id));
    it("refuses a stale sign-out without locking the replacement session", () => {
      localStorage.setItem("mira:access", "b".repeat(64));
      expect(sessionAdapter.exit.lock(id)).toBe(false);
      expect(sessionAdapter.exit.pending()).toBeNull();
    });
    it("keeps independent form warnings scoped to the original session", () => {
      const close = sessionAdapter.exit.openPasswordForm(id);
      const closePeer = sessionAdapter.exit.openPasswordForm(id);
      close();
      expect(sessionAdapter.exit.hasWork(id)).toBe(true);
      expect(sessionAdapter.exit.hasWork("b".repeat(64))).toBe(false);
      closePeer();
      expect(sessionAdapter.exit.hasWork(id)).toBe(false);
    });
    it("does not submit when there is no space for an uncertainty marker", async () => {
      const write = vi
        .spyOn(Storage.prototype, "setItem")
        .mockImplementationOnce(() => {
          throw Error("Full");
        });
      try {
        expect(await submitChange()).toBe("storage");
        expect(request).not.toHaveBeenCalled();
        expect(sessionAdapter.exit.hasWork(id)).toBe(false);
      } finally {
        write.mockRestore();
      }
    });
    it("retains only an uncertainty marker after losing a response", async () => {
      request.mockRejectedValueOnce(Error());
      await expect(submitChange()).rejects.toThrow();
      expect(sessionAdapter.exit.hasWork(id)).toBe(true);
      expect(sessionAdapter.exit.passwordUnconfirmed(id)).toBe(true);
      expect(JSON.stringify(localStorage)).not.toMatch(/current |New choice/);
      request.mockResolvedValueOnce(Response.json({ kind: "changed" }));
      expect(await submitChange()).toBe("changed");
      expect(sessionAdapter.exit.hasWork(id)).toBe(false);
    });
    it("sends both values once under the original reference", async () => {
      request.mockResolvedValueOnce(Response.json({ kind: "changed" }));
      expect(await submitChange()).toBe("changed");
      expect(request).toHaveBeenCalledExactlyOnceWith(
        "/api/password",
        expect.objectContaining({
          cache: "no-store",
          redirect: "error",
          mode: "same-origin",
          body: JSON.stringify({
            currentPassword: "current ",
            newPassword: "New choice ",
          }),
          headers: expect.objectContaining({
            "X-Mira-Session": id,
            "X-Mira-Request": "change-password",
          }),
        }),
      );
    });
    it.each([
      [503, { kind: "failed" }],
      [200, { kind: "changed", extra: true }],
      [200, { kind: "failed" }],
      [429, { kind: "paused", retryAfterSeconds: -1 }],
    ])("does not settle ambiguous result %#", async (status, payload) => {
      request.mockResolvedValueOnce(Response.json(payload, { status }));
      await expect(submitChange()).rejects.toThrow();
      expect(request).toHaveBeenCalledTimes(1);
    });
    it("never submits after local sign-out", async () => {
      localStorage.setItem("mira:sign-out", id);
      await expect(submitChange()).rejects.toThrow();
      expect(request).not.toHaveBeenCalled();
    });
    it("discards confirmation after replacement", async () => {
      request.mockImplementationOnce(async () => {
        localStorage.setItem("mira:access", "b".repeat(64));
        return Response.json({ kind: "changed" });
      });
      expect(await submitChange()).toBe("expired");
    });
  });
  describe("activity", () => {
    const id = "a".repeat(64);
    beforeEach(() => localStorage.setItem("mira:access", id));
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
      localStorage.setItem("mira:access", "a".repeat(64));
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
    const cleanup = vi.fn();
    const adapter = createSessionAdapter(checked, cleanup);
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
      cleanup.mockClear();
      localStorage.setItem("mira:access", previous);
      localStorage.setItem(prefix + "draft", "protected");
    });
    it("protects the old session before cache enumeration settles", async () => {
      const keys = vi.fn().mockRejectedValue(Error("Cache unavailable"));
      vi.stubGlobal("caches", { keys });
      request.mockResolvedValueOnce(Response.json({ authenticated: false }));
      await expect(read()).rejects.toThrow(SessionCleanupError);
      expect(cleanup).toHaveBeenLastCalledWith(true);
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
    it("clears the warning after a peer cleaned up and signed in again", async () => {
      vi.stubGlobal("caches", {
        keys: async () => {
          throw Error("Unavailable");
        },
      });
      request.mockResolvedValueOnce(Response.json({ authenticated: false }));
      await expect(read()).rejects.toThrow(SessionCleanupError);
      expect(cleanup).toHaveBeenLastCalledWith(true);
      localStorage.setItem("mira:access", next);
      request.mockResolvedValueOnce(session(next));
      await expect(read()).resolves.toBe(next);
      expect(cleanup).toHaveBeenLastCalledWith(false);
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
      expect(cleanup).toHaveBeenLastCalledWith(false);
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
      localStorage.setItem("mira:access", id);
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
      localStorage.setItem("mira:access", "b".repeat(64));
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
