import assert from "node:assert/strict";
import { sessions } from "../../../application/sign-in.ts";
import {
  registrationLinks,
  type RegistrationMail,
} from "../../../application/registration.ts";
import { sessionApi } from "../../../http/session.ts";
import { sessionSecrets } from "../../session-secrets.ts";
import { registrationStore } from "../registration.ts";
import { signInStore, readSession } from "../sign-in.ts";
import { runtimePool } from "../runtime-pool.ts";

const pool = runtimePool();
const base = Date.UTC(2025, 0, 1);
let now = base;
const mail: RegistrationMail[] = [];
let broken = false;
let failures = 0;
const origin = "https://mira.example.test";
const service = registrationLinks(
  registrationStore(pool, readSession),
  sessionSecrets,
  () => now,
  origin,
  async (message) => {
    if (broken) throw Error("Delivery unavailable");
    mail.push(message);
  },
  () => {
    failures++;
  },
  signInStore(pool),
);
const api = sessionApi(
  sessions(signInStore(pool), sessionSecrets, () => now),
  origin,
  service,
);
const request = async (
  email: string,
  remoteAddress = "192.0.2.1",
  language = "de",
) => {
  const response = await api.inject({
    url: "/api/registration-links",
    method: "POST",
    remoteAddress,
    headers: {
      origin,
      "x-mira-request": "registration-link",
      cookie: "__Host-mira-browser=" + sessionSecrets.create(),
    },
    payload: { email, language },
  });
  assert.equal(response.statusCode, 202);
  assert.deepEqual(response.json(), { accepted: true });
  assert.equal(response.headers["cache-control"], "no-store");
  assert.equal(response.headers["set-cookie"], undefined);
};
async function preview(
  index: number,
  fields?: { displayName: string; password: string },
) {
  const token = mail[index]?.body.match(/#register=([a-f0-9]{64})/)?.[1];
  if (!token) throw Error("Missing synthetic link");
  const response = await api.inject({
    url: "/api/registration",
    method: "POST",
    headers: {
      origin,
      "x-mira-request": "registration",
      cookie: "__Host-mira-browser=" + sessionSecrets.create(),
    },
    payload: { token, ...fields },
  });
  assert.equal(response.statusCode, 200);
  assert.equal(response.headers["cache-control"], "no-store");
  return response.json();
}
async function form(index: number) {
  const token = mail[index]?.body.match(/#register=([a-f0-9]{64})/)?.[1];
  if (!token) throw Error("No mail");
  const { reference } = await preview(index);
  assert.ok(reference);
  return async (password: string) => {
    const response = await api.inject({
      method: "POST",
      url: "/api/registration/complete",
      headers: {
        origin,
        "x-mira-request": "complete-registration",
        cookie:
          "__Host-mira-browser=" +
          sessionSecrets.create() +
          "; __Host-mira-registration=" +
          token,
      },
      payload: { reference, displayName: "Ana", password },
    });
    assert.equal(response.statusCode, 200);
    return response.json().kind;
  };
}
const delivered = async (expected: number) => {
  await service.drain();
  assert.equal(mail.length, expected);
};
async function checkWithdrawal(stage: string) {
  const secret = "a".repeat(64);
  if (stage === "open") {
    assert.equal((await service.preview(secret)).kind, "preview");
    return;
  }
  const reference = sessionSecrets.digest(
    "registration-preview:" + origin + ":" + secret,
  );
  assert.equal(
    (
      await service.complete(
        secret,
        reference,
        { displayName: "Ana", password: "zephyric" },
        sessionSecrets.create(),
        "peer",
      )
    ).kind,
    "invalid",
  );
}
async function checkRegistration() {
  for (const address of [
    "Sam.a+Table@example.test",
    "Jo@example.test",
    "Suspended@example.test",
    "sam@example.test",
    "Sam+tag@example.test",
    "S.am@example.test",
  ])
    await request(address);
  await delivered(0);
  await Promise.all(
    Array.from({ length: 8 }, (_, i) =>
      request("  Sam@EXAMPLE.test  ", "192.0.2." + (i + 1)),
    ),
  );
  await delivered(1);
  assert.equal(mail[0]?.to, "Sam@example.test");
  assert.ok(mail[0]?.body.includes("2025-01-02T00:00:00.000Z (UTC)"));
  assert.ok(mail[0]?.body.includes("Ignoriere"));
  const sam = "Sam@example.test";
  now += 59_999;
  await request(sam);
  await delivered(1);
  for (let i = 1; i <= 5; i++) {
    now = base + i * 60_000;
    await request(sam);
    await delivered(Math.min(5, i + 1));
  }
  now = base + 3600_000;
  await request(sam);
  await delivered(6);
  assert.equal(
    new Set(mail.map((m) => m.body.match(/#register=([a-f0-9]{64})/)?.[1]))
      .size,
    6,
  );
  assert.ok(
    mail.every((m) => m.body.includes("https://mira.example.test/#register=")),
  );
  assert.equal(failures, 0);
  broken = true;
  const retry = "Retry@example.test";
  await request(retry);
  await delivered(6);
  broken = false;
  now += 59_000;
  await request(retry);
  await delivered(6);
  now += 1000;
  await request(retry, undefined, "en");
  await delivered(7);
  assert.ok(mail[6]?.body.includes("ignore this message"));
  assert.ok(mail[6]?.body.includes("2025-01-02T01:01:00.000Z"));
  const source = "192.0.2.50";
  await Promise.all(
    Array.from({ length: 30 }, (_, i) =>
      request("Unknown" + i + "@example.test", source),
    ),
  );
  await request("Source@example.test", source);
  await delivered(7);
  now += 60_000;
  await request("Source@example.test", source);
  await delivered(8);
  assert.equal(failures, 1);
  now = base + 24 * 3600_000 - 1;
  assert.equal((await preview(0)).email, sam);
  now++;
  assert.deepEqual(
    await preview(0, { displayName: "Ana", password: "zephyric" }),
    { kind: "invalid" },
  );
  assert.deepEqual(
    await preview(1, { displayName: "Ana", password: "zephyric" }),
    { kind: "checked" },
  );
  assert.equal((await preview(1)).email, sam);
  const retryForm = await form(6);
  assert.equal(await retryForm("zephyric"), "signed-in");
  assert.equal(await retryForm("replacement"), "invalid");

  const evening = Date.UTC(2025, 0, 3, 18);
  const late = "Late@example.test";
  const early = "Early@example.test";
  now = evening;
  await request(late);
  await delivered(9);
  await request(early);
  await delivered(10);
  now += 5 * 60_000;
  await request(late);
  await delivered(11);
  await request(early);
  await delivered(12);
  const [first, second, older, newer] = await Promise.all([
    form(8),
    form(10),
    form(9),
    form(11),
  ]);
  now = evening + 24 * 3600_000 - 1;
  assert.equal(await older("zephyric"), "signed-in");
  assert.equal(await newer("replacement"), "invalid");
  now++;
  assert.equal(await first("zephyric"), "invalid");
  assert.equal(await second("zephyric"), "signed-in");
  await request(late);
  await delivered(12);
  console.log(
    "Eligibility, concurrency, failures, deadlines and source limits verified.",
  );
}
try {
  const stage = process.argv[2];
  if (stage) await checkWithdrawal(stage);
  else await checkRegistration();
} finally {
  await api.close();
  await service.drain();
  await pool.end();
}
