interface Balance {
  rank: number;
  pactSourceId?: string;
  remaining: number;
}
export interface SlotSpend extends Balance {
  activate?: "start" | "resume";
  id: string;
  version: string;
}
export function decideSpend(
  state: {
    version: string;
    active: boolean;
    balances: Balance[];
    capacities: Balance[];
  },
  request: SlotSpend,
): { index: number; remaining: number } | undefined {
  if (
    !state.active ||
    state.version !== request.version ||
    !Number.isSafeInteger(request.remaining) ||
    request.remaining < 1
  )
    return;
  const matches = (row: Balance) =>
    row.rank === request.rank && row.pactSourceId === request.pactSourceId;
  const capacity = state.capacities.find(matches);
  const index = state.balances.findIndex(matches);
  if (
    !capacity ||
    request.remaining > capacity.remaining ||
    state.balances[index]?.remaining !== request.remaining
  )
    return;
  return { index, remaining: request.remaining - 1 };
}
