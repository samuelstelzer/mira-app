import type { DamageDraft } from "@/features/character-sheet/damageViewModel";

function balance(value: unknown) {
  if (value === undefined) return;
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0)
    throw Error("Invalid hit points");
  return value;
}

export function restoreDamage(serialized: string): DamageDraft {
  const value: unknown = JSON.parse(serialized);
  if (
    !value ||
    typeof value !== "object" ||
    !("amount" in value) ||
    typeof value.amount !== "string" ||
    !("basis" in value) ||
    !value.basis ||
    typeof value.basis !== "object" ||
    Array.isArray(value.basis)
  )
    throw Error("Invalid draft");
  const { basis, amount } = value;
  return {
    amount,
    basis: {
      current: balance("current" in basis ? basis.current : undefined),
      temporary: balance("temporary" in basis ? basis.temporary : undefined),
      maximum: balance("maximum" in basis ? basis.maximum : undefined),
    },
  };
}
