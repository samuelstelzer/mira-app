import { describe, it, expect } from "vitest";
import {
  mailbox,
  retryAfter,
  readActiveSession,
  sessionActive,
  sessionRemainingMs,
  decideSignIn,
  type Attempt,
} from "../sign-in.ts";

const minute = 60_000;
const attempt: Attempt = {
  addressFailures: [],
  sourceFailures: [],
  account: { id: "sam", passwordHash: "test", suspended: false },
};
const verify = async (input: string, hash?: string) =>
  input === "Café " && hash === "test";
describe("decideSignIn", () => {
  it("clears only the mailbox on successful NFC sign-in", async () => {
    expect(
      await decideSignIn(
        { ...attempt, addressFailures: [1], sourceFailures: [1] },
        "Cafe\u0301 ",
        verify,
        2,
      ),
    ).toEqual({ kind: "signed-in", accountId: "sam" });
  });
  it.each(["Café", "café "])(
    "counts the entire password %s",
    async (password) => {
      expect(
        await decideSignIn(
          { ...attempt, addressFailures: [0, 1], sourceFailures: [1] },
          password,
          verify,
          15 * minute,
        ),
      ).toEqual({
        kind: "invalid",
        addressFailures: [1, 15 * minute],
        sourceFailures: [1, 15 * minute],
      });
    },
  );
  it.each([undefined, { id: "sam", passwordHash: "test", suspended: true }])(
    "counts failure five for a missing or suspended account",
    async (account) => {
      expect(
        await decideSignIn(
          { ...attempt, account, addressFailures: [0, 1, 2, 3] },
          "Café ",
          verify,
          4,
        ),
      ).toMatchObject({ kind: "invalid", retryAfterSeconds: 900 });
    },
  );
  it.each([
    { addressFailures: [0, 1, 2, 3, 4] },
    { sourceFailures: Array<number>(30).fill(4) },
  ])("neither verifies nor extends a pause", async (history) => {
    expect(
      await decideSignIn(
        { ...attempt, ...history },
        "Café ",
        async () => {
          throw Error();
        },
        minute + 4,
      ),
    ).toEqual({ kind: "paused", retryAfterSeconds: 840 });
  });
  it("pauses the source on the thirtieth failure even for a fresh mailbox", async () => {
    const result = await decideSignIn(
      { ...attempt, sourceFailures: Array<number>(29).fill(1) },
      "wrong",
      verify,
      minute,
    );
    expect(result).toMatchObject({
      kind: "invalid",
      addressFailures: [minute],
      retryAfterSeconds: 900,
    });
  });
  it.each([undefined, { id: "sam", passwordHash: "hash", suspended: true }])(
    "performs password verification before denying access",
    async (account) => {
      const checked: string[] = [];
      const result = await decideSignIn(
        { ...attempt, account },
        "wrong",
        async (value) => {
          checked.push(value);
          return false;
        },
        0,
      );
      expect(checked).toEqual(["wrong"]);
      expect(result.kind).toBe("invalid");
    },
  );
  it("accepts valid credentials when the pause ends", async () => {
    expect(
      await decideSignIn(
        { ...attempt, addressFailures: [0, 1, 2, 3, 4] },
        "Café ",
        verify,
        15 * minute + 4,
      ),
    ).toMatchObject({ kind: "signed-in" });
  });
});
describe("mailbox", () => {
  it("preserves the literal local part", () =>
    expect(mailbox(" Sam.a+Tag@EXAMPLE.test ")).toBe("Sam.a+Tag@example.test"));
});
describe("retryAfter", () => {
  const failures = [0, 1, 2, 3, 4].map((n) => n * minute);
  it.each([
    [4 * minute, 900],
    [18 * minute + 999, 60],
    [19 * minute - 1, 1],
    [19 * minute, 0],
  ])("measures the pause from failure five at %i", (now, seconds) =>
    expect(retryAfter(failures, 5, now)).toBe(seconds),
  );
  it("expires old failures before the threshold", () =>
    expect(retryAfter([0, 1, 2, 3, 15 * minute], 5, 15 * minute)).toBe(0));
});
describe("readActiveSession", () => {
  const initial = { signedInAt: 0, lastActiveAt: 0, suspended: false };
  const renewed = { ...initial, lastActiveAt: 239 * minute };

  it.each([
    ["renewal", renewed, renewed],
    ["expiry", initial, undefined],
    ["revocation", undefined, undefined],
  ] as const)(
    "checks %s when the deadline passes during the final read",
    async (_, next, expected) => {
      let now = 239 * minute;
      let stored: typeof initial | undefined = initial;
      const pending = readActiveSession(
        () => Promise.resolve(stored),
        () => now,
      );
      // The first read captured the old deadline but its result is still in flight.
      stored = next;
      now = 240 * minute;
      expect(await pending).toEqual(expected);
    },
  );
});
describe("sessionRemainingMs", () => {
  it.each([
    [180, 120, 180],
    [180, 225, 240],
    [1380, 1410, 60],
  ])(
    "reports the bounded lifetime from request minute %i with activity at %i",
    (start, last, expected) => {
      expect(
        sessionRemainingMs(
          { signedInAt: 0, lastActiveAt: last * minute, suspended: false },
          start * minute,
        ),
      ).toBe(expected * minute);
    },
  );
});
describe("sessionActive", () => {
  it.each([
    [0, 239, true],
    [0, 240, false],
    [1439, 1440, false],
    [1438, 1439, true],
  ])(
    "checks both deadlines after activity at %i and now %i",
    (last, now, active) => {
      expect(
        sessionActive(
          { signedInAt: 0, lastActiveAt: last * minute, suspended: false },
          now * minute,
        ),
      ).toBe(active);
    },
  );
  it("rejects suspended accounts", () =>
    expect(
      sessionActive({ signedInAt: 0, lastActiveAt: 0, suspended: true }, 1),
    ).toBe(false));
});
