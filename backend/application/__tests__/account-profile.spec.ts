import { describe, expect, it } from "vitest";
import { changeProfile } from "../account-profile.ts";

const current = {
  displayName: "Sam",
  player: true,
  dungeonMaster: true,
  version: "current",
};
const edit = { ...current, displayName: "  Léa  Kim  " };
describe("changeProfile", () => {
  it("saves a role change even when the name matches", () => {
    expect(changeProfile(current, { ...current, player: false })).toEqual({
      kind: "change",
      displayName: "Sam",
      player: false,
      dungeonMaster: true,
    });
  });
  it("preserves both roles and internal spaces", () => {
    expect(changeProfile(current, edit)).toEqual({
      kind: "change",
      displayName: "Léa  Kim",
      player: true,
      dungeonMaster: true,
    });
  });
  it.each(["🎲", "É".repeat(63) + "🎲"])("accepts %s", (displayName) => {
    expect(changeProfile(current, { ...edit, displayName })).toEqual({
      kind: "change",
      displayName,
      player: true,
      dungeonMaster: true,
    });
  });
  it.each([" ", "A\nB", "A\u0001B", "\ud800", "🎲".repeat(65)])(
    "rejects invalid input %#",
    (displayName) => {
      expect(changeProfile(current, { ...edit, displayName })).toEqual({
        kind: "invalid",
      });
    },
  );
  it("refuses a stale base even when the name matches", () => {
    expect(changeProfile(current, { ...current, version: "old" })).toEqual({
      kind: "conflict",
    });
  });
  it("leaves a trimmed match untouched", () => {
    expect(changeProfile(current, { ...edit, displayName: " Sam " })).toEqual({
      kind: "unchanged",
    });
  });
});
