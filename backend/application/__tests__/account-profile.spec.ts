import { describe, expect, it } from "vitest";
import { changeName } from "../account-profile.ts";

const current = {
  displayName: "Sam",
  player: true,
  dungeonMaster: true,
  version: "current",
};
const edit = { displayName: "  Léa  Kim  ", version: "current" };
describe("changeName", () => {
  it("preserves both roles and internal spaces", () => {
    expect(changeName(current, edit)).toEqual({
      kind: "change",
      displayName: "Léa  Kim",
    });
  });
  it.each(["🎲", "É".repeat(63) + "🎲"])("accepts %s", (displayName) => {
    expect(changeName(current, { ...edit, displayName })).toEqual({
      kind: "change",
      displayName,
    });
  });
  it.each([" ", "A\nB", "A\u0001B", "\ud800", "🎲".repeat(65)])(
    "rejects invalid input %#",
    (displayName) => {
      expect(changeName(current, { ...edit, displayName })).toEqual({
        kind: "invalid",
      });
    },
  );
  it("refuses a stale base even when the name matches", () => {
    expect(changeName(current, { displayName: "Sam", version: "old" })).toEqual(
      { kind: "conflict" },
    );
  });
  it("leaves a trimmed match untouched", () => {
    expect(changeName(current, { ...edit, displayName: " Sam " })).toEqual({
      kind: "unchanged",
    });
  });
});
