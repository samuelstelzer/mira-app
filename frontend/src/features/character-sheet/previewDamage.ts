import type { DamageBasis } from "./damageViewModel";

export function previewDamage(
  raw: string,
  { current, maximum, temporary }: DamageBasis,
) {
  const amount = Number(raw);
  if (!/^\d+$/.test(raw) || !Number.isSafeInteger(amount) || amount <= 0)
    return "invalid" as const;
  if (current === undefined)
    return temporary === undefined
      ? ("missingBoth" as const)
      : ("missingCurrent" as const);
  if (temporary === undefined) return "missingTemporary" as const;
  if (
    [current, temporary, maximum].some(
      (value) =>
        value !== undefined && (!Number.isSafeInteger(value) || value < 0),
    ) ||
    (maximum !== undefined && current > maximum)
  )
    return "inconsistent" as const;
  const absorbed = Math.min(amount, temporary);
  const remaining = amount - absorbed;
  const lost = Math.min(remaining, current);
  return {
    absorbed,
    lost,
    excess: remaining - lost,
    current: current - lost,
    temporary: temporary - absorbed,
  };
}
