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
function currentSpend(
  state: { active: boolean; version: string },
  request: { version: string; remaining: number },
  amount: number,
) {
  return (
    state.active &&
    state.version === request.version &&
    Number.isSafeInteger(amount) &&
    amount > 0 &&
    Number.isSafeInteger(request.remaining) &&
    request.remaining >= amount
  );
}
function deduct<T extends { remaining: number }>(
  state: Supply<T>,
  request: { version: string; remaining: number },
  amount: number,
  matches: (row: T) => boolean,
) {
  if (!currentSpend(state, request, amount)) return;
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

interface CounterIdentity {
  sourceId: string;
  key: string;
}
export interface CounterSpend extends CounterIdentity {
  id: string;
  version: string;
  remaining: number;
  amount: number;
  linkKey?: string;
}
interface CounterBalance extends CounterIdentity {
  maximum: number;
  minimum?: number;
  remaining?: number;
  links: { key: string; cost: number }[];
}
export function decideCounter(
  state: { version: string; active: boolean; counters: CounterBalance[] },
  request: CounterSpend,
) {
  if (!currentSpend(state, request, request.amount)) return;
  const index = state.counters.findIndex(
    (c) => c.sourceId === request.sourceId && c.key === request.key,
  );
  const pool = state.counters[index];
  if (
    !pool ||
    pool.remaining !== request.remaining ||
    pool.remaining > pool.maximum
  )
    return;
  if (
    request.linkKey !== undefined &&
    pool.links.find((link) => link.key === request.linkKey)?.cost !==
      request.amount
  )
    return;
  const remaining = pool.remaining - request.amount;
  if (remaining < (pool.minimum ?? 0)) return;
  return { index, remaining };
}
