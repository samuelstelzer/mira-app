import type { calculateSpellGrants } from "./spell-grants.ts";

type Grant = ReturnType<typeof calculateSpellGrants>[number];

// A preview never changes a source's eligibility or reserves a resource.
export function previewSpell(
  grant: Grant,
  rank: number,
  cost: "slot" | "free",
) {
  const { rank: minimum, rankDice: formula } = grant;
  if (
    !formula ||
    !minimum ||
    !Number.isInteger(rank) ||
    rank < minimum ||
    rank > 9
  )
    throw new Error("Invalid preview rank");
  if (!(
    (cost === "slot" && grant.allowsSlot) ||
    (cost === "free" && grant.usesPerLongRest)
  ))
    throw new Error("Invalid cost option");
  const dice = formula.base + (rank - minimum) * formula.perRank;
  if (!Number.isSafeInteger(dice)) throw new Error("Invalid preview amount");
  function blocked() {
    if (rank > grant.rankMaximum) return "rankForbidden" as const;
    if (cost === "slot" && !grant.slots[rank]) return "noCapacity" as const;
    return grant.reason;
  }
  const reason = blocked();
  return {
    rank,
    cost,
    dice,
    sides: formula.sides,
    bonus: formula.bonus,
    ...(reason ? { reason } : {}),
  };
}
