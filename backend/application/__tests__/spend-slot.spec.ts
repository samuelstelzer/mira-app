import { describe, it, expect } from "vitest";
import { decideSpend } from "../spend-slot.ts";

describe("decideSpend", () => {
  const request = { id: "one", rank: 2, remaining: 1, version: "current" };
  const shared = { rank: 2, remaining: 1 };
  const pact = { ...shared, pactSourceId: "warlock" };
  const state = {
    version: "current",
    active: true,
    balances: [pact, shared],
    capacities: [{ ...shared, remaining: 2 }, pact],
  };
  it("charges only the chosen shared rank once", () => {
    expect(decideSpend(state, request)).toEqual({ index: 1, remaining: 0 });
  });
  it("selects pact magic independently", () => {
    expect(decideSpend(state, { ...request, pactSourceId: "warlock" })).toEqual(
      { index: 0, remaining: 0 },
    );
  });
  it.each([
    { active: false },
    { version: "other" },
    { balances: [pact] },
    { balances: [{ ...shared, remaining: 0 }, pact] },
    { balances: [{ ...shared, remaining: 2 }] },
    { capacities: [pact] },
  ])("refuses a stale or unavailable choice given %o", (change) => {
    expect(decideSpend({ ...state, ...change }, request)).toBeUndefined();
  });
});
