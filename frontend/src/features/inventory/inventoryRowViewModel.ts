export type EquipmentActionViewModel = {
  kind: "prepare" | "confirm" | "discard" | "review";
  item: string;
};
export interface EquipmentGroupViewModel {
  armor: boolean;
  edit?: EquipmentEditViewModel;
  editable: boolean;
  writable: boolean;
  provisional: boolean;
  saved?: string;
}
export interface EquipmentEditViewModel {
  armor?: boolean;
  conflictingItem?: string;
  item: string;
  equipped: boolean;
  before: number;
  current?: number;
  after?: number;
  state:
    "draft" | "saving" | "unknown" | "invalid" | "conflict" | "unavailable";
}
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
  missing?: "armor" | "speed";
  armor?: {
    active: boolean;
    base?: number;
    bonus?: number;
    modifiers?: { ability: string; value: number }[];
  };
  equipmentBasis?: string;
  attuned?: boolean;
  speed?: { active: boolean; value: number };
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
