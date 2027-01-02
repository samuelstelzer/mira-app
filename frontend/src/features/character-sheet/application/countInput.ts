export type CountAction =
  | { kind: "edit"; item: string; input: string; definitionId?: string }
  | { kind: "discard" | "review" | "confirm"; item: string };

export function parseTotal(input: string) {
  if (!/^[0-9]+$/.test(input)) return;
  const total = Number(input);
  return total <= 2147483647 ? total : undefined;
}
export function resultingTotal({
  input,
  before,
  definitionId,
}: {
  input: string;
  before: number;
  definitionId?: string;
}) {
  const value = parseTotal(input);
  if (!definitionId || value === undefined) return value;
  if (value > 0 && before + value <= 2147483647) return before + value;
}
