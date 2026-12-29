import { describe, expect, it } from "vitest";
import { sheetDestination } from "@/app/sheetDestination";

describe("sheetDestination", () => {
  const target = "a".repeat(64);
  const item = "00000000-0000-4000-8000-000000000105";
  const link = "#character=" + target;
  it.each([
    [link, { target }],
    [link + "&detail=walking", { target, detail: "walking" }],
    [link + "&detail=walking&item=" + item, { target, detail: item }],
    [link + "&detail=walking&item=", { target: "invalid" }],
    [link + "&item=" + item, { target: "invalid" }],
    ["#character=bad", { target: "invalid" }],
    ["#other", undefined],
  ])(
    "recognises %s without falling back to an unrelated character",
    (hash, expected) => {
      expect(sheetDestination(String(hash))).toEqual(expected);
    },
  );
});
