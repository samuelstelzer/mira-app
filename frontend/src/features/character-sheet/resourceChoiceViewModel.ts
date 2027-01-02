export interface CounterPool {
  sourceId: string;
  key: string;
  source: { de: string; en: string };
  name: { de: string; en: string };
  description: { de: string; en: string };
  unit: "points" | "uses";
  maximum: number;
  minimum?: number;
  remaining?: number;
  recovery: "long" | "shortOrLong";
  links: {
    key: string;
    name: { de: string; en: string };
    itemId?: string;
    cost: number;
  }[];
}
export interface DicePool {
  classId: string;
  die: number;
  maximum: number;
  remaining: number | null;
  recovery?: "long";
  source?: { name?: { de: string; en?: string }; edition: string };
}
export type ResourceChoice =
  | {
      rank?: never;
      pactSourceId?: never;
      dice?: never;
      counter: {
        sourceId: string;
        key: string;
        linkKey?: string;
        input: string;
      };
    }
  | { rank: number; pactSourceId?: string; dice?: never; counter?: never }
  | {
      rank?: never;
      pactSourceId?: never;
      counter?: never;
      dice: { classId: string; die: number; input: string };
    };
export interface FeatCostViewModel {
  pool: CounterPool;
  allowance: ResourceChoice & { feat: string };
  slot: ResourceChoice & { feat: string };
}
export type ResourceIntent = ResourceChoice & {
  feat?: string;
  draftId?: string;
  action: "prepare" | "confirm" | "discard" | "edit";
};
export type ResourcePreview = ResourceChoice & {
  feat?: string;
  activate?: "start" | "resume";
  evening?: number;
  id: string;
  state: "draft" | "pending" | "saved" | "rejected";
  remaining: number;
  sameSession: boolean;
  unsavedInput?: string;
};
