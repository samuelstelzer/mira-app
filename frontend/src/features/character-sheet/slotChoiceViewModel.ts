export interface SlotChoice {
  rank: number;
  pactSourceId?: string;
}
export interface SlotIntent extends SlotChoice {
  action: "prepare" | "confirm" | "discard";
}
export interface SlotPreview extends SlotChoice {
  id: string;
  state: "draft" | "pending" | "saved" | "rejected";
  remaining: number;
  sameSession: boolean;
}
