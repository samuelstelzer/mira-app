export type CountActionViewModel =
  | { kind: "edit"; item: string; input: string }
  | { kind: "discard" | "review" | "confirm"; item: string };
export interface CorrectionViewModel {
  item: string;
  before: number;
  input: string;
  total?: number;
  state:
    "draft" | "saving" | "unknown" | "conflict" | "invalid" | "unavailable";
}
export interface InventoryRowViewModel {
  id: string;
  code: string;
  quantity: number;
  basis?: string;
  name?: { de: string; en?: string };
}
