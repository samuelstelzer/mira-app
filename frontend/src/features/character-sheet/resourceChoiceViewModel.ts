export interface DicePool {
  classId: string;
  die: number;
  maximum: number;
  remaining: number | null;
  recovery?: "long";
  source?: { name?: { de: string; en?: string }; edition: string };
}
export type ResourceChoice =
  | { rank: number; pactSourceId?: string; dice?: never }
  | {
      rank?: never;
      pactSourceId?: never;
      dice: { classId: string; die: number; input: string };
    };
export type ResourceIntent = ResourceChoice & {
  action: "prepare" | "confirm" | "discard" | "edit";
};
export type ResourcePreview = ResourceChoice & {
  activate?: "start" | "resume";
  evening?: number;
  id: string;
  state: "draft" | "pending" | "saved" | "rejected";
  remaining: number;
  sameSession: boolean;
};
