import { describe, it, expect } from "vitest";
import {
  sessions,
  type SignInStore,
  type StoredSession,
} from "../../application/sign-in.ts";
import { sessionApi } from "../session.ts";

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
  let session: StoredSession | undefined;
  let now = 0;
  const store: SignInStore = {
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
        create: () => token,
        digest: (value) => "digest:" + value,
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
describe("sessionApi", () => {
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
  it("never refreshes a session through passive checks", async () => {
    const { api, setTime } = fixture();
    await api.inject(post);
    const check = () =>
      api.inject({
        url: post.url,
        headers: { cookie: headers.cookie + "; __Host-mira-session=" + token },
      });
    setTime(14_399_999);
    expect((await check()).json()).toEqual({ authenticated: true });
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
