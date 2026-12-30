import { describe, it, expect, vi } from "vitest";
import { changePassword, type PasswordStore } from "../change-password.ts";

function setup(now = 100, sourceFailures: number[] = []) {
  const hashPassword = vi.fn(async (value: string) => "salted:" + value);
  const verify = vi.fn(async (value: string) => value === "Café noir ");
  const session = {
    signedInAt: 0,
    lastActiveAt: 0,
    suspended: false,
    sessionDigest: "token",
  };
  const store: PasswordStore = {
    async change(_, decide, active) {
      const decision = await decide(
        {
          account: { id: "sam", passwordHash: "stored", suspended: false },
          sourceFailures,
          addressFailures: [],
        },
        session,
      );
      if (decision.kind === "replace" && !active(session))
        return { kind: "session-changed" };
      return decision.kind === "replace" ? { kind: "changed" } : decision;
    },
  };
  const submit = changePassword(
    store,
    { digest: (v) => v, verify, hashPassword },
    () => now,
  );
  return {
    verify,
    hashPassword,
    run: (next: string, current = "Cafe\u0301 noir ", id = "sign-out:token") =>
      submit("browser", "token", id, "peer", current, next),
  };
}

describe("changing the original session's password", () => {
  it.each([
    ["Café noir ", "unchanged"],
    ["1234567", "length"],
    ["🌕".repeat(129), "length"],
    ["PaSsWoRd", "blocked"],
  ])("rejects %s without hashing", async (value, error) => {
    const { run, hashPassword } = setup();
    expect(await run(value)).toEqual({ kind: error });
    expect(hashPassword).not.toHaveBeenCalled();
  });
  it.each([8, 128])(
    "preserves spaces and normalizes %i code points",
    async (size) => {
      const { run, hashPassword } = setup();
      expect(await run("e\u0301" + "🌕".repeat(size - 2) + " ")).toEqual({
        kind: "changed",
      });
      expect(hashPassword).toHaveBeenCalledWith(
        "é" + "🌕".repeat(size - 2) + " ",
      );
    },
  );
  it.each(["", "Café noir", "café noir "])(
    "checks current value %s before the new choice",
    async (value) => {
      expect(await setup().run("123", value)).toEqual({ kind: "incorrect" });
    },
  );
  it("does not verify a stale tab or expired session", async () => {
    for (const [time, id] of [
      [100, "other"],
      [14400000, "sign-out:token"],
    ] as const) {
      const { run, verify } = setup(time);
      expect(await run("different", undefined, id)).toEqual({
        kind: "session-changed",
      });
      expect(verify).not.toHaveBeenCalled();
    }
  });
  it("shares the sign-in source pause without extending it", async () => {
    const { run, verify } = setup(60000, Array(30).fill(0));
    expect(await run("different")).toEqual({
      kind: "paused",
      retryAfterSeconds: 840,
    });
    expect(verify).not.toHaveBeenCalled();
  });
});
