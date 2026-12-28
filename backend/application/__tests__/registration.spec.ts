import { describe, it, expect } from "vitest";
import {
  registrationLinks,
  type RegistrationStore,
  type RegistrationMail,
  registrationAddress,
  mayIssue,
  countRequest,
} from "../registration.ts";

describe("registrationLinks", () => {
  function fixture(eligible = true) {
    const mail: RegistrationMail[] = [];
    const store: RegistrationStore = {
      async lookup() {
        return undefined;
      },
      async admit() {
        return true;
      },
      async issue(_email, decide) {
        return decide({ approved: eligible, accountExists: false, issues: [] });
      },
    };
    const service = registrationLinks(
      store,
      { create: () => "secret", digest: (value) => "digest:" + value },
      () => 0,
      "https://mira.example.test",
      async (message) => {
        mail.push(message);
      },
      () => {
        throw Error("Unexpected delivery failure");
      },
    );
    return { store, service, mail };
  }
  it.each([0, 1])(
    "rejects links at or beyond expiry by %i ms",
    async (late) => {
      const { store, service } = fixture();
      store.lookup = async () => ({
        email: "Jo@example.test",
        expiresAt: -late,
      });
      expect(await service.preview("secret")).toEqual({ kind: "invalid" });
    },
  );
  it("never substitutes another valid cookie on reload", async () => {
    const { store, service } = fixture();
    store.lookup = async () => ({ email: "Jo@example.test", expiresAt: 1 });
    expect(
      await service.preview("secret", undefined, "another-reference"),
    ).toEqual({ kind: "invalid" });
  });
  it("checks the scoped digest and never returns credentials", async () => {
    const { store, service } = fixture();
    store.lookup = async (digest) =>
      digest === "digest:registration:https://mira.example.test:secret"
        ? { email: "Jo@example.test", expiresAt: 1 }
        : undefined;
    expect(await service.preview("other")).toEqual({ kind: "invalid" });
    expect(await service.preview("secret")).toEqual({
      kind: "preview",
      email: "Jo@example.test",
      reference: "digest:registration-preview:https://mira.example.test:secret",
    });
    expect(
      await service.preview("secret", {
        displayName: "Ana",
        password: "password",
      }),
    ).toEqual({ kind: "errors", nameInvalid: false, passwordError: "blocked" });
    expect(
      await service.preview("secret", {
        displayName: "Ana",
        password: "zephyric",
      }),
    ).toEqual({ kind: "checked" });
  });
  it("returns before eligibility is known", async () => {
    const { store, service, mail } = fixture();
    const gate = Promise.withResolvers<void>();
    const issue = store.issue;
    store.issue = async (...args) => {
      await gate.promise;
      return issue(...args);
    };
    expect(await service.request(" Sam@EXAMPLE.test ", "de", "peer")).toBe(
      "accepted",
    );
    expect(mail).toEqual([]);
    gate.resolve();
    await service.drain();
    expect(mail[0]?.to).toBe("Sam@example.test");
    expect(mail[0]?.body).toContain(
      "https://mira.example.test/#register=secret",
    );
    expect(mail[0]?.body).toContain("1970-01-02T00:00:00.000Z");
  });
  it.each([
    "no approval",
    "existing account",
    "source limit",
    "recent link",
  ] as const)("keeps %s private", async (reason) => {
    const { store, service, mail } = fixture();
    store.admit = async () => reason !== "source limit";
    store.issue = async (_email, decide) =>
      decide({
        approved: reason !== "no approval",
        accountExists: reason === "existing account",
        issues: reason === "recent link" ? [0] : [],
      });
    expect(await service.request("Sam@example.test", "en", "peer")).toBe(
      "accepted",
    );
    await service.drain();
    expect(mail).toEqual([]);
  });
});
describe("registrationAddress", () => {
  it("retains the exact local part and folds only the domain", () => {
    expect(registrationAddress("  Sam.a+Tag@EXAMPLE.test  ")).toBe(
      "Sam.a+Tag@example.test",
    );
  });
  it.each([
    "",
    "Sam",
    "a@b@c.test",
    "a@b.test,c@d.test",
    "A <a@b.test>",
    "a..b@host.test",
    ".a@host.test",
    "a.@host.test",
    "a b@host.test",
    "a@-host.test",
    "a@host-.test",
    "a@host..test",
    "a@host",
    "a@ho_st.test",
    "a@b.test\nBcc: other",
    "a".repeat(65) + "@host.test",
  ])("rejects malformed or multiple mailboxes (%s)", (value) => {
    expect(registrationAddress(value)).toBeUndefined();
  });
});
describe("mayIssue", () => {
  const minute = 60_000;
  it.each([
    [59_999, false],
    [60_000, true],
  ])("checks the minute boundary at %i ms", (time, allowed) => {
    expect(mayIssue([0], time)).toBe(allowed);
  });
  it.each([
    [5, false],
    [59, false],
    [60, true],
  ])("checks five previous issues at minute %i", (time, allowed) => {
    expect(
      mayIssue([0, minute, 2 * minute, 3 * minute, 4 * minute], time * minute),
    ).toBe(allowed);
  });
});
describe("countRequest", () => {
  const full = Array<number>(30).fill(0);
  it("drops excess requests without extending the source window", () => {
    expect(countRequest(full, 59_999)).toBeUndefined();
    expect(countRequest(full, 60_000)).toEqual([60_000]);
  });
});
