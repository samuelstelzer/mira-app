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
interface DiceBalance {
  classId: string;
  die: number;
  remaining: number;
}
export interface DiceSpend extends DiceBalance {
  id: string;
  version: string;
  amount: number;
}
interface Supply<T> {
  version: string;
  active: boolean;
  balances: T[];
  capacities: T[];
}
function deduct<T extends { remaining: number }>(
  state: Supply<T>,
  request: { version: string; remaining: number },
  amount: number,
  matches: (row: T) => boolean,
) {
  if (
    !state.active ||
    state.version !== request.version ||
    !Number.isSafeInteger(amount) ||
    amount < 1 ||
    !Number.isSafeInteger(request.remaining) ||
    request.remaining < amount
  )
    return;
  const capacity = state.capacities.find(matches);
  const index = state.balances.findIndex(matches);
  if (
    !capacity ||
    request.remaining > capacity.remaining ||
    state.balances[index]?.remaining !== request.remaining
  )
    return;
  return { index, remaining: request.remaining - amount };
}
export function decideSpend(state: Supply<Balance>, request: SlotSpend) {
  return deduct(
    state,
    request,
    1,
    (row) =>
      row.rank === request.rank && row.pactSourceId === request.pactSourceId,
  );
}
export function decideHitDice(state: Supply<DiceBalance>, request: DiceSpend) {
  return deduct(
    state,
    request,
    request.amount,
    (row) => row.classId === request.classId && row.die === request.die,
  );
}
