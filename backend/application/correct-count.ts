import type { EquipmentChange } from "./equipment.ts";
export interface Correction {
  item: string;
  basis: string;
  operation: string;
  total: number;
}
export type Outcome = "saved" | "invalid" | "unavailable" | "conflict";
interface Addition extends Omit<Correction, "total"> {
  amount: number;
  definitionId: string;
}
export function receiveItem(
  stacks: readonly {
    id: string;
    definitionId: string;
    quantity: number;
    basis?: string;
  }[],
  options: readonly { id: string; basis: string; stackable: boolean }[],
  { item, definitionId, basis, amount }: Omit<Addition, "operation">,
) {
  const option = options.find((o) => o.id === definitionId);
  if (!option) return "unavailable";
  const current =
    item === "new"
      ? { definitionId, quantity: 0, basis: option.basis }
      : stacks.find((s) => s.id === item);
  if (!current) return "unavailable";
  if (!option.stackable && (item !== "new" || amount !== 1)) return "invalid";
  if (!current.basis || current.definitionId !== definitionId) return "invalid";
  if (current.basis !== basis) return "conflict";
  const total = current.quantity + amount;
  if (!Number.isInteger(amount) || amount <= 0 || total > 2147483647)
    return "invalid";
  return { total };
}
export type CorrectCount = (
  request: (Correction | Addition | EquipmentChange) & {
    browser: string;
    token: string;
    session: string;
    target: string;
  },
) => Promise<
  Outcome | { outcome: "saved"; item: string } | "unauthorized" | "denied"
>;

export function countDecision(
  current: { id: string; quantity: number; basis?: string } | undefined,
  { item, basis, total }: Omit<Correction, "operation">,
) {
  if (!current || current.id !== item) return "unavailable";
  if (
    !current.basis ||
    !Number.isInteger(total) ||
    total < 0 ||
    total > 2147483647
  )
    return "invalid";
  return current.basis === basis ? { total } : "conflict";
}
