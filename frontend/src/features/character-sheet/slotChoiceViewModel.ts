export interface SlotChoice {
  rank: number;
  pactSourceId?: string;
}
export interface SlotIntent extends SlotChoice {
  action: "prepare" | "confirm" | "discard";
}
export interface SlotPreview extends SlotChoice {
  activate?: "start" | "resume";
  evening?: number;
  id: string;
  state: "draft" | "pending" | "saved" | "rejected";
  remaining: number;
  sameSession: boolean;
}
