import { describe, expect, it } from "vitest";
import { finishDuration } from "@/features/character-sheet/finishDuration";

describe("finishDuration", () => {
  const start = Date.UTC(2026, 11, 29, 23);
  const at = (minutes: number) => start + minutes * 60000;
  it.each([
    [0, [], 0],
    [120, [30, 75], 75],
    [3000, [30, 75, 120, 150], 2925],
    [135, [30, 75, 120], 75],
  ] as const)(
    "previews active minutes at %i with boundaries %j",
    (end, changes, minutes) => {
      expect(finishDuration(start, changes.map(at), at(end), at(3000))).toBe(
        minutes * 60000,
      );
    },
  );
  it.each([
    [-1, []],
    [61, []],
    [30, [15, 35]],
    [60, [5, 25, 20, 30]],
  ] as const)(
    "rejects an invalid preview at %i with boundaries %j",
    (end, changes) => {
      expect(
        finishDuration(start, changes.map(at), at(end), at(60)),
      ).toBeUndefined();
    },
  );
});
