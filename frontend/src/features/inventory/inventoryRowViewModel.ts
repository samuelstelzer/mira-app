export type CountActionViewModel =
  | { kind: "edit"; item: string; input: string; definitionId?: string }
  | { kind: "discard" | "review" | "confirm"; item: string };
export interface CorrectionViewModel {
  creating?: boolean;
  individual?: Pick<ItemOptionViewModel, "name" | "origin" | "edition">;
  definitionId?: string;
  item: string;
  before: number;
  input: string;
  total?: number;
  state:
    "draft" | "saving" | "unknown" | "conflict" | "invalid" | "unavailable";
}
export interface InventoryRowViewModel {
  definitionId?: string;
  localName?: string;
  id: string;
  code: string;
  quantity: number;
  basis?: string;
  name?: { de: string; en?: string };
}
export interface ItemOptionViewModel {
  stackable: boolean;
  id: string;
  name: { de: string; en?: string };
  origin: "homebrew" | "compendium";
  edition?: string;
}
