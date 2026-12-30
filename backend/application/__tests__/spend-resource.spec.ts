import { describe, it, expect } from "vitest";
import { decideSpend, decideHitDice } from "../spend-resource.ts";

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

describe("decideHitDice", () => {
  const chosen = { classId: "second", die: 8, remaining: 2 };
  const state = {
    active: true,
    version: "current",
    balances: [{ ...chosen, classId: "first" }, chosen],
    capacities: [{ ...chosen, classId: "first" }, chosen],
  };
  const request = { ...chosen, version: "current", id: "one", amount: 2 };
  it("spends multiple dice only from the selected class even for identical sizes", () => {
    expect(decideHitDice(state, request)).toEqual({ index: 1, remaining: 0 });
  });
  it.each([
    { amount: 0 },
    { amount: -1 },
    { amount: 1.5 },
    { amount: 3 },
    { classId: "absent" },
    { die: 10 },
    { remaining: 1 },
    { version: "old" },
  ])("rejects an invalid or stale spend %o", (change) => {
    expect(decideHitDice(state, { ...request, ...change })).toBeUndefined();
  });
  it.each([
    { active: false },
    { balances: [] },
    { capacities: [] },
    { capacities: [{ ...chosen, remaining: 1 }] },
  ])("rejects unavailable dice %o", (change) => {
    expect(decideHitDice({ ...state, ...change }, request)).toBeUndefined();
  });
});
