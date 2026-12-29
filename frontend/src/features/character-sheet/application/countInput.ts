export type CountAction =
  | { kind: "edit"; item: string; input: string }
  | { kind: "discard" | "review" | "confirm"; item: string };

export function parseTotal(input: string) {
  if (!/^[0-9]+$/.test(input)) return;
  const total = Number(input);
  return total <= 2147483647 ? total : undefined;
}
