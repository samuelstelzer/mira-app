export interface Correction {
  item: string;
  basis: string;
  operation: string;
  total: number;
}
export type Outcome = "saved" | "invalid" | "unavailable" | "conflict";
export type CorrectCount = (
  request: Correction & {
    browser: string;
    token: string;
    session: string;
    target: string;
  },
) => Promise<Outcome | "unauthorized" | "denied">;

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
  return current.basis === basis ? "apply" : "conflict";
}
