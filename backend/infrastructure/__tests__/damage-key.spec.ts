import { describe, expect, it } from "vitest";
import { damageKey } from "../session-secrets.ts";

describe("damageKey", () => {
  const browser = "a".repeat(64),
    owner = "owner",
    character = "b".repeat(64);
  it("binds protected input to the browser, account and character independently", () => {
    const key = damageKey(browser, owner, character);
    expect(key).toMatch(/^[a-f0-9]{64}$/);
    expect(damageKey(browser, owner, character)).toBe(key);
    expect(damageKey("c".repeat(64), owner, character)).not.toBe(key);
    expect(damageKey(browser, "another", character)).not.toBe(key);
    expect(damageKey(browser, owner, "d".repeat(64))).not.toBe(key);
  });
});
