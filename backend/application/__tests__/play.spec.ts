import { describe, it, expect } from "vitest";
import { preview, decideStart } from "../play.ts";

describe("preview", () => {
  it("starts at one in the player's empty sequence", () => {
    expect(preview(null)).toBe(1);
  });
  it("counts from the greatest existing number", () => {
    expect(preview(47)).toBe(48);
  });
});
describe("decideStart", () => {
  const proposal = { operation: "original", number: 3 };
  const active = { ...proposal, startedAt: 42, lastActivityAt: 42 };
  it("records both times at confirmation", () => {
    expect(decideStart(proposal, "original", 42)).toEqual({
      kind: "insert",
      play: active,
    });
  });
  it("acknowledges the same start without changing time", () => {
    expect(decideStart(active, "original", 100)).toEqual({ kind: "confirmed" });
  });
  it.each([proposal, active])("rejects a stale operation for %o", (state) => {
    expect(decideStart(state, "other", 100)).toEqual({ kind: "conflict" });
  });
});
