import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createProfileAdapter } from "@/app/profileAdapter";

const session = "a".repeat(64);
const saved = { displayName: "Sam", player: false, dungeonMaster: true };
const owner = "b".repeat(64),
  version = "c".repeat(64);
const headers = {
  "X-Mira-Remaining-Ms": "10000",
  "X-Mira-Profile": owner,
  "X-Mira-Version": version,
  "X-Mira-Draft-Key": "d".repeat(64),
};
describe("profile adapter", () => {
  const expired = vi.fn();
  const personalProfile = createProfileAdapter();
  const source = personalProfile(session, expired);
  const read = () => source.read(new AbortController().signal);
  describe("given an unconfirmed save", () => {
    const edit = {
      ...saved,
      displayName: "Ana",
      owner,
      version,
      operation: crypto.randomUUID(),
    };
    const fetch = vi.fn<typeof globalThis.fetch>();
    beforeEach(async () => {
      fetch
        .mockReset()
        .mockResolvedValueOnce(Response.json(saved, { headers }))
        .mockRejectedValueOnce(Error());
      vi.stubGlobal("fetch", fetch);
      await read();
      expect(await source.save(edit, new AbortController().signal)).toEqual({
        kind: "unconfirmed",
      });
      fetch.mockClear();
    });
    it("confirms by receipt even if the latest values differ", async () => {
      fetch.mockResolvedValueOnce(
        Response.json(saved, {
          headers: {
            ...headers,
            "X-Mira-Receipt": "applied",
            "X-Mira-Version": "f".repeat(64),
          },
        }),
      );
      expect(
        await source.reconcile(
          edit.operation,
          false,
          new AbortController().signal,
        ),
      ).toMatchObject({ kind: "confirmed", profile: saved });
      expect(fetch).toHaveBeenCalledOnce();
      expect(fetch).toHaveBeenCalledWith(
        "/api/account-profile",
        expect.objectContaining({
          headers: {
            "X-Mira-Operation": edit.operation,
            "X-Mira-Session": session,
          },
        }),
      );
      expect(Object.keys(localStorage)).toEqual(["mira:access"]);
    });
    it("blocks an editor remounted in the submitting document until the first response settles", async () => {
      const remounted = createProfileAdapter()(session, expired);
      vi.stubGlobal("navigator", {
        onLine: true,
        locks: {
          request: (
            _key: string,
            _options: LockOptions,
            run: (lock: null) => unknown,
          ) => run(null),
        },
      });
      fetch.mockResolvedValueOnce(Response.json(saved, { headers }));
      await expect(
        remounted.read(new AbortController().signal),
      ).rejects.toThrow();
      expect(Object.values(localStorage)).toContainEqual(
        expect.stringMatching(/^pending:/),
      );
    });
    it("leaves a live first submission with its originating tab", async () => {
      const slot = Object.keys(localStorage).find((key) =>
        key.includes(":profile:"),
      );
      if (!slot) throw Error();
      const record = localStorage.getItem(slot);
      if (!record) throw Error();
      const other = slot.slice(0, slot.lastIndexOf(":") + 1) + "peer";
      localStorage.setItem(other, record);
      localStorage.removeItem(slot);
      vi.stubGlobal("navigator", {
        onLine: true,
        locks: {
          request: (
            _key: string,
            _options: LockOptions,
            run: (lock: null) => unknown,
          ) => run(null),
        },
      });
      fetch.mockResolvedValueOnce(Response.json(saved, { headers }));
      expect((await read()).draft).toBeUndefined();
      expect(localStorage.getItem(other)).toBe(record);
    });
    it.each(["missing", "bad", undefined])(
      "never guesses success from matching data and receipt %s",
      async (receipt) => {
        fetch.mockResolvedValueOnce(
          Response.json(
            { ...saved, displayName: "Ana" },
            {
              headers: {
                ...headers,
                ...(receipt ? { "X-Mira-Receipt": receipt } : {}),
              },
            },
          ),
        );
        const result = await source.reconcile(
          edit.operation,
          false,
          new AbortController().signal,
        );
        expect(result.kind).toBe(
          receipt === "missing" ? "missing" : "unconfirmed",
        );
        expect(fetch).toHaveBeenCalledOnce();
        expect(Object.values(localStorage)).toContainEqual(
          expect.stringMatching(/^pending:/),
        );
      },
    );
    it("checks the receipt again on a concurrent retry conflict", async () => {
      const next = { ...headers, "X-Mira-Version": "f".repeat(64) };
      fetch
        .mockResolvedValueOnce(
          Response.json(saved, {
            headers: { ...headers, "X-Mira-Receipt": "missing" },
          }),
        )
        .mockResolvedValueOnce(
          Response.json(saved, { headers: next, status: 409 }),
        )
        .mockResolvedValueOnce(
          Response.json(saved, {
            headers: { ...next, "X-Mira-Receipt": "applied" },
          }),
        );
      expect(
        (
          await source.reconcile(
            edit.operation,
            true,
            new AbortController().signal,
          )
        ).kind,
      ).toBe("confirmed");
      expect(fetch.mock.calls[1]?.[1]?.body).toBe(JSON.stringify(edit));
      expect(Object.keys(localStorage)).toEqual(["mira:access"]);
    });
    it.each(["mira:sign-out", "mira:access"])(
      "discards a late receipt after %s changes",
      async (key) => {
        fetch.mockImplementationOnce(async () => {
          localStorage.setItem(key, "changed");
          return Response.json(saved, {
            headers: { ...headers, "X-Mira-Receipt": "applied" },
          });
        });
        expect(
          await source.reconcile(
            edit.operation,
            true,
            new AbortController().signal,
          ),
        ).toEqual({ kind: "unconfirmed" });
        expect(fetch).toHaveBeenCalledOnce();
        expect(Object.values(localStorage)).toContainEqual(
          expect.stringMatching(/^pending:/),
        );
      },
    );
    it("keeps the original operation when the repeated request also loses its response", async () => {
      fetch
        .mockResolvedValueOnce(
          Response.json(saved, {
            headers: { ...headers, "X-Mira-Receipt": "missing" },
          }),
        )
        .mockRejectedValueOnce(Error())
        .mockResolvedValueOnce(Response.json(saved, { headers }));
      const result = await source.reconcile(
        edit.operation,
        true,
        new AbortController().signal,
      );
      expect(result.kind).toBe("unconfirmed");
      expect((await read()).draft).toEqual(edit);
    });
    it("never resends a draft when a different tab has reused the slot", async () => {
      const slot = Object.keys(localStorage).find((key) =>
        key.includes(":profile:"),
      );
      if (!slot) throw Error();
      fetch.mockImplementationOnce(async () => {
        localStorage.setItem(slot, "draft:other");
        return Response.json(saved, {
          headers: { ...headers, "X-Mira-Receipt": "missing" },
        });
      });
      expect(
        await source.reconcile(
          edit.operation,
          true,
          new AbortController().signal,
        ),
      ).toEqual({ kind: "unconfirmed" });
      expect(fetch).toHaveBeenCalledOnce();
      expect(localStorage.getItem(slot)).toBe("draft:other");
    });
  });
  beforeEach(() => {
    expired.mockClear();
    vi.stubGlobal("navigator", {
      onLine: true,
      locks: {
        request: (_key: string, _options: LockOptions, run: () => unknown) =>
          run(),
      },
    });
    localStorage.setItem("mira:access", session);
  });
  afterEach(() => {
    localStorage.clear();
    vi.unstubAllGlobals();
  });
  it("sends the session binding and returns only confirmed values", async () => {
    const fetch = vi.fn(async () => Response.json(saved, { headers }));
    vi.stubGlobal("fetch", fetch);
    await expect(read()).resolves.toEqual({ ...saved, owner, version });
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
  it.each([false, true])(
    "restores a name-only draft from the previous editor, pending %s",
    async (pending) => {
      const fetch = vi.fn(async () => Response.json(saved, { headers }));
      vi.stubGlobal("fetch", fetch);
      await read();
      const legacy = {
        displayName: "Ana",
        owner,
        version,
        ...(pending ? { operation: crypto.randomUUID() } : {}),
      };
      // @ts-expect-error The previous editor sealed drafts before the role fields existed.
      await source.protect(legacy);
      const latest = { displayName: "Jo", player: true, dungeonMaster: false };
      const currentVersion = "e".repeat(64);
      fetch.mockResolvedValueOnce(
        Response.json(latest, {
          headers: { ...headers, "X-Mira-Version": currentVersion },
        }),
      );
      expect(await read()).toEqual({
        ...latest,
        owner,
        version: currentVersion,
        draft: { ...legacy, player: true, dungeonMaster: false },
      });
    },
  );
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
  it.each([
    ["profile_unavailable", "failed"],
    ["unconfirmed", "unconfirmed"],
    ["unavailable", "unconfirmed"],
  ])("maps %s without repeating", async (code, kind) => {
    vi.stubGlobal("fetch", async () => Response.json(saved, { headers }));
    await read();
    const fetch = vi.fn(async () => Response.json({ code }, { status: 503 }));
    vi.stubGlobal("fetch", fetch);
    const edit = {
      ...saved,
      displayName: "Ana",
      version,
      owner,
      operation: crypto.randomUUID(),
    };
    await expect(
      source.save(edit, new AbortController().signal),
    ).resolves.toEqual({ kind });
    expect(fetch).toHaveBeenCalledOnce();
    expect(fetch).toHaveBeenCalledWith(
      "/api/account-profile",
      expect.objectContaining({ method: "POST", body: JSON.stringify(edit) }),
    );
  });
  it.each([
    ["invalid_name", "invalid"],
    ["invalid_roles", "invalidRoles"],
  ])("returns %s to the editor with both inputs intact", async (code, kind) => {
    const fetch = vi.fn(async () => Response.json(saved, { headers }));
    vi.stubGlobal("fetch", fetch);
    await read();
    fetch.mockResolvedValueOnce(Response.json({ code }, { status: 422 }));
    const draft = {
      ...saved,
      owner,
      version,
      displayName: "Ana",
      player: true,
    };
    expect(
      await source.save(
        { ...draft, operation: crypto.randomUUID() },
        new AbortController().signal,
      ),
    ).toEqual({ kind });
    expect((await read()).draft).toEqual(draft);
  });
  it("does not confirm a save with different roles", async () => {
    vi.stubGlobal("fetch", async () => Response.json(saved, { headers }));
    await read();
    const edit = {
      ...saved,
      owner,
      version,
      player: true,
      operation: crypto.randomUUID(),
    };
    expect(await source.save(edit, new AbortController().signal)).toEqual({
      kind: "unconfirmed",
    });
    expect((await read()).draft).toEqual(edit);
  });
  it("retains the original operation when confirmation is already stale", async () => {
    const fetch = vi.fn(async () => Response.json(saved, { headers }));
    vi.stubGlobal("fetch", fetch);
    await read();
    const edit = {
      owner,
      version,
      ...saved,
      displayName: "Ana",
      operation: crypto.randomUUID(),
    };
    fetch.mockImplementationOnce(async () => {
      vi.spyOn(Date, "now").mockReturnValue(Date.now() + 20000);
      return Response.json({ ...saved, displayName: "Ana" }, { headers });
    });
    try {
      expect(await source.save(edit, new AbortController().signal)).toEqual({
        kind: "unconfirmed",
      });
      expect((await read()).draft).toEqual(edit);
    } finally {
      vi.restoreAllMocks();
    }
  });
  it("reads only after the covered editor's submission has settled", async () => {
    const fetch = vi.fn(async () => Response.json(saved, { headers }));
    vi.stubGlobal("fetch", fetch);
    await read();
    let rejectSave!: () => void;
    fetch.mockImplementationOnce(
      () =>
        new Promise<Response>((resolve) => {
          rejectSave = () =>
            resolve(
              Response.json({ code: "profile_unavailable" }, { status: 503 }),
            );
        }),
    );
    const view = new AbortController();
    const saving = source.save(
      {
        ...saved,
        owner,
        version,
        displayName: "Ana",
        operation: crypto.randomUUID(),
      },
      view.signal,
    );
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
    view.abort();
    const fresh = personalProfile(session, expired).read(
      new AbortController().signal,
    );
    const callsBeforeReply = fetch.mock.calls.length;
    rejectSave();
    await saving;
    const restored = await fresh;
    expect(callsBeforeReply).toBe(2);
    expect(restored.draft).toEqual({
      ...saved,
      owner,
      version,
      displayName: "Ana",
    });
  });
  it("keeps a draft when the editor closes before dispatch", async () => {
    const fetch = vi.fn(async () => Response.json(saved, { headers }));
    vi.stubGlobal("fetch", fetch);
    await read();
    const view = new AbortController();
    const saving = source.save(
      {
        ...saved,
        owner,
        version,
        displayName: "Ana",
        operation: crypto.randomUUID(),
      },
      view.signal,
    );
    view.abort();
    await saving;
    expect(fetch).toHaveBeenCalledOnce();
    expect((await read()).draft).toEqual({
      owner,
      version,
      ...saved,
      displayName: "Ana",
    });
  });
  it("does not decode a reserved marker as an encrypted draft", async () => {
    vi.stubGlobal("fetch", async () => Response.json(saved, { headers }));
    await read();
    source.reserve();
    expect((await read()).draft).toBeUndefined();
  });
  it("blocks new reads once sign-out starts", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    localStorage.setItem("mira:sign-out", "pending");
    await expect(read()).rejects.toThrow();
    expect(fetch).not.toHaveBeenCalled();
  });
});
