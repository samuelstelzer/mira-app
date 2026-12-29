import assert from "node:assert/strict";
import { sessions } from "../../../application/sign-in.ts";
import { sessionApi } from "../../../http/session.ts";
import { sessionSecrets } from "../../session-secrets.ts";
import { signInStore } from "../sign-in.ts";

import { runtimePool } from "../runtime-pool.ts";
const pool = runtimePool();
const store = signInStore(pool);
const origin = "https://mira.example.test";
// Finish all simulated pauses well before the independent live browser cases.
let now = Date.now() - 24 * 3600_000;
const api = sessionApi(
  sessions(store, sessionSecrets, () => now),
  origin,
);
const url = "/api/session";
const browser = sessionSecrets.create();
const cookie = "__Host-mira-browser=" + browser;
const headers = { origin, cookie, "x-mira-request": "sign-in" };
function signIn(
  email: string,
  binding = browser,
  password = "Café at the table ",
) {
  return api.inject({
    method: "POST",
    url,
    headers: { ...headers, cookie: "__Host-mira-browser=" + binding },
    payload: { email, password },
  });
}

try {
  const responses = await Promise.all([
    signIn("Sam.a+Table@example.test"),
    signIn("Jo@example.test"),
  ]);
  assert.deepEqual(responses.map((r) => r.statusCode).sort(), [200, 409]);
  const token = responses.find((r) => r.statusCode === 200)?.cookies[0]?.value;
  assert.ok(token);
  const stored = await store.session(sessionSecrets.digest(browser));
  assert.ok(stored);
  assert.ok(stored.sessionDigest === sessionSecrets.digest(token));
  const current = async () => {
    const response = await api.inject({
      url,
      headers: { cookie: cookie + "; __Host-mira-session=" + token },
    });
    assert.equal(response.statusCode, 200);
    return response.json().authenticated;
  };
  now = stored.signedInAt + 4 * 3600_000 - 1;
  assert.equal(await current(), true);
  now += 1;
  assert.equal(await current(), false);
  assert.equal((await signIn("Jo@example.test")).statusCode, 200);
  assert.equal(await current(), false);
  const replacement = await store.session(sessionSecrets.digest(browser));
  assert.equal(replacement?.signedInAt, now);
  console.log(
    "Concurrent sign-in, session digest, expiry and rotation verified.",
  );

  const sam = "Sam.a+Table@example.test";
  const first = sessionSecrets.create();
  const second = sessionSecrets.create();
  const wrong = () => signIn(sam, second, "wrong password");
  for (let i = 0; i < 4; i++) assert.equal((await wrong()).statusCode, 401);
  const success = await signIn(sam, first);
  assert.equal(success.statusCode, 200);
  const active = success.cookies[0]?.value;
  assert.ok(active);
  // The next failure would already trigger the pause without a committed reset.
  for (let i = 0; i < 4; i++) assert.equal((await wrong()).statusCode, 401);
  const paused = await wrong();
  assert.equal(paused.statusCode, 429);
  assert.equal(paused.json().retryAfterSeconds, 900);
  now += 899_000;
  const retry = await signIn(sam, second);
  assert.equal(retry.statusCode, 429);
  assert.equal(retry.json().retryAfterSeconds, 1);
  const stillActive = await api.inject({
    url,
    headers: {
      cookie:
        "__Host-mira-browser=" + first + "; __Host-mira-session=" + active,
    },
  });
  assert.equal(stillActive.json().authenticated, true);
  now += 1000;
  assert.equal((await signIn(sam, second)).statusCode, 200);
  console.log(
    "Address reset, independent session and exact pause boundary verified.",
  );
} finally {
  await api.close();
  await pool.end();
}
