import { describe, it, expect } from "vitest";
import {
  sessions,
  sessionDeadline,
  type SignInStore,
  type StoredSession,
} from "../../application/sign-in.ts";
import { sessionApi } from "../session.ts";
function digest(value: string) {
  return value.startsWith("sign-out:") ? "d".repeat(64) : "digest:" + value;
}

const origin = "https://mira.example.test";
const browser = "a".repeat(64);
const token = "b".repeat(64);
const headers = {
  origin,
  "x-mira-request": "sign-in",
  cookie: "__Host-mira-browser=" + browser,
};
const post = {
  method: "POST",
  url: "/api/session",
  headers,
  payload: { email: "Sam@example.test", password: "secret!" },
} as const;
function fixture(registration?: Parameters<typeof sessionApi>[2]) {
  let session: (StoredSession & { accountId: string }) | undefined;
  let now = 0;
  const store: SignInStore = {
    async activity(binding, secret, _target, accept) {
      if (
        !session ||
        binding !== digest(browser) ||
        secret !== session.sessionDigest
      )
        return;
      const at = accept(session);
      if (at === undefined) return;
      session.lastActiveAt = at;
      return sessionDeadline(session) - at;
    },
    async signOutTarget(id) {
      if (session && digest("sign-out:" + session.sessionDigest) === id)
        return { ...session, browserDigest: digest(browser) };
    },
    async expire(binding, secret) {
      if (binding === digest(browser) && secret === session?.sessionDigest)
        session = undefined;
    },
    async session() {
      return session;
    },
    async attempt(keys, decide) {
      const result = await decide(
        {
          account: { id: "sam", passwordHash: "hash", suspended: false },
          addressFailures: [],
          sourceFailures: [],
        },
        session,
      );
      if (result.kind === "signed-in")
        session = {
          accountId: result.accountId,
          signedInAt: now,
          lastActiveAt: now,
          suspended: false,
          sessionDigest: keys.sessionDigest,
        };
      return result;
    },
  };
  const api = sessionApi(
    sessions(
      store,
      {
        creationKey: () => "e".repeat(64),
        create: () => token,
        digest,
        verify: async (password) => password === "secret!",
      },
      () => now,
    ),
    origin,
    registration,
  );
  return {
    api,
    store,
    setTime: (time: number) => {
      now = time;
    },
  };
}

it("keeps a restorable submission sealed until the account signs in again", async () => {
  const { api } = fixture();
  await api.inject(post);
  const pending = { "x-mira-creation-session": "d".repeat(64) };
  const missing = await api.inject({ url: "/api/session", headers: pending });
  expect(missing.headers["x-mira-creation-pending"]).toBe("1");
  expect(missing.headers["x-mira-creation-key"]).toBeUndefined();
  const expiredBinding = await api.inject({
    url: "/api/session",
    headers: { ...pending, cookie: "__Host-mira-session=" + token },
  });
  expect(expiredBinding.headers["x-mira-creation-pending"]).toBe("1");
  expect(expiredBinding.headers["x-mira-creation-key"]).toBeUndefined();
  const active = await api.inject({
    url: "/api/session",
    headers: {
      ...pending,
      cookie: headers.cookie + "; __Host-mira-session=" + token,
    },
  });
  expect(active.headers["x-mira-creation-key"]).toMatch(/^[a-f0-9]{64}$/);
  expect(active.body).not.toContain("creation");
});

describe("registration preview", () => {
  const preview = {
    ...post,
    url: "/api/registration",
    headers: { ...headers, "x-mira-request": "registration" },
    payload: { token },
  };
  it.each([
    { origin: "null" },
    { cookie: "" },
    { "x-mira-request": "sign-in" },
    { "sec-fetch-site": "cross-site" },
  ])("requires same-origin browser proof %#", async (changes) => {
    const { api } = fixture();
    expect(
      (
        await api.inject({
          ...preview,
          headers: { ...preview.headers, ...changes },
        })
      ).statusCode,
    ).toBe(403);
    await api.close();
  });
  it.each([
    { email: "Other@example.test" },
    { password: "unpaired" },
    { displayName: "Ana" },
  ])("rejects unexpected fields %#", async (fields) => {
    const { api } = fixture();
    expect(
      (await api.inject({ ...preview, payload: { token, ...fields } }))
        .statusCode,
    ).toBe(400);
    await api.close();
  });
  it("requires sign-out even before revealing whether a link is valid", async () => {
    const { api } = fixture();
    await api.inject(post);
    const response = await api.inject({
      ...preview,
      headers: {
        ...preview.headers,
        cookie: headers.cookie + "; __Host-mira-session=" + token,
      },
    });
    expect(response.statusCode).toBe(409);
    expect(response.json()).toEqual({ code: "session_changed" });
    await api.close();
  });
});
describe("registration completion", () => {
  const completion = {
    ...post,
    url: "/api/registration/complete",
    headers: {
      ...headers,
      "x-mira-request": "complete-registration",
      cookie: headers.cookie + "; __Host-mira-registration=" + token,
    },
    payload: {
      reference: "d".repeat(64),
      displayName: "Ana",
      password: "zephyric",
    },
  };
  it.each([
    { origin: "null" },
    { cookie: "" },
    { "x-mira-request": "registration" },
    { "sec-fetch-site": "cross-site" },
  ])("rejects untrusted completion %#", async (changes) => {
    const { api } = fixture();
    expect(
      (
        await api.inject({
          ...completion,
          headers: { ...completion.headers, ...changes },
        })
      ).statusCode,
    ).toBe(403);
    await api.close();
  });
  it.each([
    { email: "Other@example.test" },
    { token },
    { password: null },
    { reference: undefined },
  ])("rejects substituted or incomplete input %#", async (changes) => {
    const { api } = fixture();
    expect(
      (
        await api.inject({
          ...completion,
          payload: { ...completion.payload, ...changes },
        })
      ).statusCode,
    ).toBe(400);
    await api.close();
  });
  it("only sends the new secret in a protected cookie", async () => {
    const { api } = fixture({
      async request() {
        throw Error();
      },
      async preview() {
        throw Error();
      },
      async complete() {
        return { kind: "signed-in", token };
      },
    });
    const result = await api.inject(completion);
    expect(result.json()).toEqual({ kind: "signed-in" });
    expect(result.headers["set-cookie"]).toContain(
      "__Host-mira-session=" +
        token +
        "; Path=/; Secure; HttpOnly; SameSite=Strict",
    );
    await api.close();
  });
});
describe("registration request", () => {
  const link = {
    ...post,
    url: "/api/registration-links",
    headers: { ...headers, "x-mira-request": "registration-link" },
    payload: { email: "Sam@example.test", language: "de" },
  };
  it.each([
    { origin: "null" },
    { origin: "" },
    { cookie: "" },
    { "sec-fetch-site": "cross-site" },
    { "x-mira-request": "sign-in" },
  ])("rejects untrusted submissions %o", async (changes) => {
    const { api } = fixture();
    expect(
      (await api.inject({ ...link, headers: { ...link.headers, ...changes } }))
        .statusCode,
    ).toBe(403);
    await api.close();
  });
  it.each([{ language: "fr" }, { password: "bad" }, { email: ["address"] }])(
    "rejects a malformed payload %o",
    async (changes) => {
      const { api } = fixture();
      expect(
        (
          await api.inject({
            ...link,
            payload: { ...link.payload, ...changes },
          })
        ).statusCode,
      ).toBe(400);
      await api.close();
    },
  );
  it("reports an intake outage without reflecting input or errors", async () => {
    const { api } = fixture({
      async complete() {
        throw Error();
      },
      async preview() {
        throw Error();
      },
      async request() {
        throw Error("private");
      },
    });
    const response = await api.inject(link);
    expect(response.statusCode).toBe(503);
    expect(response.json()).toEqual({ code: "unavailable" });
    await api.close();
  });
});
describe("session activity", () => {
  const hour = 3600000;
  const activity = {
    method: "POST",
    url: "/api/session/activity",
    headers: {
      ...headers,
      cookie: headers.cookie + "; __Host-mira-session=" + token,
      "x-mira-request": "activity",
      "x-mira-session": "d".repeat(64),
    },
  } as const;
  it("counts a deliberate interaction before testing the next idle boundary", async () => {
    const { api, setTime, store } = fixture();
    await api.inject(post);
    setTime(1.5 * hour);
    const renewed = await api.inject(activity);
    expect(renewed.statusCode).toBe(204);
    expect(renewed.headers["x-mira-remaining-ms"]).toBe("14400000");
    setTime(5.5 * hour);
    expect((await api.inject(activity)).statusCode).toBe(401);
    expect((await store.session(browser))?.lastActiveAt).toBe(1.5 * hour);
    await api.close();
  });
  it("caps hourly activity at 24 hours", async () => {
    const { api, setTime } = fixture();
    await api.inject(post);
    for (let i = 1; i < 24; i++) {
      setTime(i * hour);
      const result = await api.inject(activity);
      expect(result.statusCode).toBe(204);
      expect(Number(result.headers["x-mira-remaining-ms"])).toBe(
        Math.min(4, 24 - i) * hour,
      );
    }
    setTime(24 * hour);
    expect((await api.inject(activity)).statusCode).toBe(401);
    await api.close();
  });
  it.each([
    [{ origin: "null" }, 403],
    [{ "x-mira-request": "sign-in" }, 403],
    [{ cookie: headers.cookie }, 401],
    [{ "x-mira-session": "c".repeat(64) }, 401],
  ] as const)("rejects an unbound interaction %#", async (changes, status) => {
    const { api, setTime, store } = fixture();
    await api.inject(post);
    setTime(hour);
    expect(
      (
        await api.inject({
          ...activity,
          headers: { ...activity.headers, ...changes },
        })
      ).statusCode,
    ).toBe(status);
    expect((await store.session(browser))?.lastActiveAt).toBe(0);
    await api.close();
  });
});
describe("sessionApi", () => {
  it.each([
    { origin: "https://other.example.test" },
    { origin: "" },
    { "sec-fetch-site": "cross-site" },
    { "x-mira-request": "sign-in" },
    { "x-mira-sign-out": "bad" },
    { cookie: "" },
    { cookie: "__Host-mira-browser=" + "c".repeat(64) },
  ])("rejects untrusted sign-out %o", async (changes) => {
    const { api, store } = fixture();
    await api.inject(post);
    const response = await api.inject({
      method: "DELETE",
      url: post.url,
      headers: {
        ...headers,
        "x-mira-request": "sign-out",
        "x-mira-sign-out": digest("sign-out:" + digest(token)),
        ...changes,
      },
    });
    expect(response.statusCode).toBe(403);
    expect(await store.session(browser)).toBeDefined();
    await api.close();
  });
  it("only confirms expiry without the binding at the server deadline", async () => {
    const { api, setTime } = fixture();
    await api.inject(post);
    setTime(14_400_000);
    const result = await api.inject({
      method: "DELETE",
      url: post.url,
      headers: {
        origin,
        "x-mira-request": "sign-out",
        "x-mira-sign-out": digest("sign-out:" + digest(token)),
      },
    });
    expect(result.statusCode).toBe(204);
    expect(result.headers["set-cookie"]).toBeUndefined();
    await api.close();
  });
  it("ends only the confirmed session even after losing its access cookie", async () => {
    const { api } = fixture();
    await api.inject(post);
    const check = () =>
      api.inject({
        url: post.url,
        headers: { cookie: headers.cookie + "; __Host-mira-session=" + token },
      });
    const { signOutId } = (await check()).json();
    expect(signOutId).toMatch(/^[a-f0-9]{64}$/);
    const end = () =>
      api.inject({
        method: "DELETE",
        url: post.url,
        headers: {
          ...headers,
          "x-mira-request": "sign-out",
          "x-mira-sign-out": signOutId,
        },
      });
    expect((await end()).statusCode).toBe(204);
    expect((await check()).json()).toEqual({ authenticated: false });
    expect((await end()).statusCode).toBe(204);
    await api.close();
  });
  it.each([
    { origin: "https://other.example.test" },
    { origin: "null" },
    { "x-mira-request": "missing" },
    { cookie: "" },
  ])("rejects untrusted sign-in %o", async (changes) => {
    const { api, store } = fixture();
    const result = await api.inject({
      ...post,
      headers: { ...headers, ...changes },
    });
    expect(result.statusCode).toBe(403);
    expect(await store.session(browser)).toBeUndefined();
    await api.close();
  });
  it("creates a fresh cookie without putting the secret in the response body", async () => {
    const { api } = fixture();
    const result = await api.inject(post);
    expect(result.statusCode).toBe(200);
    expect(result.json()).toEqual({ authenticated: true });
    expect(result.headers["cache-control"]).toBe("no-store");
    expect(result.cookies[0]).toMatchObject({
      name: "__Host-mira-session",
      value: token,
      httpOnly: true,
      secure: true,
      path: "/",
      sameSite: "Strict",
    });
    await api.close();
  });
  it("rejects replacement even if the client did not receive the response", async () => {
    const { api } = fixture();
    await api.inject(post);
    expect((await api.inject(post)).statusCode).toBe(409);
    await api.close();
  });
  it("requires both secrets and recovers when the session cookie was never delivered", async () => {
    const { api } = fixture();
    await api.inject(post);
    const result = await api.inject({ url: post.url, headers });
    expect(result.json()).toEqual({ authenticated: false });
    expect(result.cookies[0]).toMatchObject({
      name: "__Host-mira-browser",
      httpOnly: true,
      secure: true,
    });
    expect(
      (
        await api.inject({
          url: post.url,
          headers: { cookie: "__Host-mira-session=" + token },
        })
      ).json(),
    ).toEqual({ authenticated: false });
    await api.close();
  });
  it("reports the remaining wait in both response and header", async () => {
    const { api, store } = fixture();
    store.attempt = async () => ({ kind: "paused", retryAfterSeconds: 137 });
    const result = await api.inject(post);
    expect(result.statusCode).toBe(429);
    expect(result.headers["retry-after"]).toBe("137");
    expect(result.json()).toEqual({ code: "paused", retryAfterSeconds: 137 });
    await api.close();
  });
  it("only replaces a known session after a browser restart with valid credentials", async () => {
    const { api } = fixture();
    await api.inject(post);
    const previous = { ...headers, "x-mira-previous": "d".repeat(64) };
    const response = await api.inject({ url: post.url, headers: previous });
    expect(response.json()).toEqual({ authenticated: false });
    expect(response.headers["x-mira-expired"]).toBe("d".repeat(64));
    expect(response.headers["set-cookie"]).toBeUndefined();
    for (const input of [
      { ...previous, "x-mira-previous": "a".repeat(64) },
      {
        ...previous,
        cookie: headers.cookie + "; __Host-mira-session=" + token,
      },
    ]) {
      expect((await api.inject({ ...post, headers: input })).statusCode).toBe(
        409,
      );
    }
    expect(
      (
        await api.inject({
          ...post,
          headers: previous,
          payload: { ...post.payload, password: "wrong" },
        })
      ).statusCode,
    ).toBe(401);
    expect((await api.inject({ ...post, headers: previous })).statusCode).toBe(
      200,
    );
    await api.close();
  });
  it("never refreshes a session through passive checks", async () => {
    const { api, setTime } = fixture();
    await api.inject(post);
    const check = () =>
      api.inject({
        url: post.url,
        headers: { cookie: headers.cookie + "; __Host-mira-session=" + token },
      });
    setTime(14_399_999);
    expect((await check()).json()).toMatchObject({ authenticated: true });
    setTime(14_400_000);
    expect((await check()).json()).toEqual({ authenticated: false });
    await api.close();
  });
  it("does not return credentials or technical errors", async () => {
    const { api, store } = fixture();
    store.attempt = async () => {
      throw new Error("secret!");
    };
    const result = await api.inject(post);
    expect(result.statusCode).toBe(503);
    expect(result.json()).toEqual({ code: "unavailable" });
    const malformed = await api.inject({
      ...post,
      headers: { ...headers, "content-type": "application/json" },
      payload: '{"password":"secret!"',
    });
    expect(malformed.statusCode).toBe(400);
    expect(malformed.body).not.toContain("secret!");
    await api.close();
  });
  it("offers no synthetic character route even after successful sign-in", async () => {
    const { api } = fixture();
    await api.inject(post);
    expect(
      (
        await api.inject({
          url: "/api/character",
          headers: {
            cookie: headers.cookie + "; __Host-mira-session=" + token,
          },
        })
      ).statusCode,
    ).toBe(404);
    await api.close();
  });
});

describe("public reading on the session server", () => {
  it.each([
    "/api/catalogue",
    "/api/catalogue/spell",
    "/api/catalogue/class",
    "/api/name-search?q=Bless",
    "/api/rules/opaque?from=catalogue",
  ])(
    "permits public reads at %s without a session and blocks cross-site access",
    async (url) => {
      const { api } = fixture();
      api.get(new URL(url, origin).pathname, async () => []);
      try {
        expect((await api.inject({ url })).statusCode).toBe(200);
        expect(
          (
            await api.inject({
              url,
              headers: { "sec-fetch-site": "cross-site" },
            })
          ).statusCode,
        ).toBe(403);
      } finally {
        await api.close();
      }
    },
  );
  it("keeps the personal path exact", async () => {
    const { api } = fixture();
    api.get("/api/character", async () => []);
    try {
      expect(
        (await api.inject({ url: "/api/character?target=other" })).statusCode,
      ).toBe(404);
    } finally {
      await api.close();
    }
  });
});
