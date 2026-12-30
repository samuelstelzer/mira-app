import type { CharacterInput } from "@mira/character-mechanics";

export type ResourceWork = (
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
    }
) & {
  // Browser-only grouping for alternative payments. The request keeps the exact pool and action ID.
  feat?: string;
  activate?: "start" | "resume";
  evening?: number;
  id: string;
  operation: string;
  version: string;

  remaining: number;
  state: "draft" | "pending" | "rejected" | "saved";
};

export interface CharacterData {
  play?: {
    slotVersion?: string;
    operation: string;
    number: number;
    timing?: {
      startedAt: Date;
      lastActivityAt: Date;
      since: Date;
      playedMs: number;
      status: "active" | "paused";
      transition: string;
    };
    pending: boolean;
    changed?: boolean;
  };
  counters?: {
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
  }[];
  diceSources?: {
    id: string;
    name?: { de: string; en?: string };
    edition: string;
  }[];
  hitDiceRecovery?: "long";
  hitDice?: { classId: string; die: number; remaining: number }[];
  slotBalances?: { rank: number; remaining: number; pactSourceId?: string }[];
  slotSources?: {
    id: string;
    name: { de: string; en?: string };
    edition: string;
    recovery: "long" | "shortOrLong";
  }[];
  name: string;
  spells?: {
    classId: string;
    grantKey: string;
    spellId: string;
    prepared: boolean;
    className: { de: string; en?: string };
    name: { de: string; en?: string };
    rank: number;
    edition: string;
  }[];
  input: CharacterInput;
  portraitUrl?: string;
  illustrationUrl?: string;
}

export interface CharacterSource {
  resources?: {
    list(): ResourceWork[];
    replace(
      previous: ResourceWork | undefined,
      next: ResourceWork | undefined,
    ): boolean;
    submit(
      work: ResourceWork,
      check: boolean,
      signal: AbortSignal,
    ): Promise<"confirmed" | "rejected" | "uncertain" | "ready">;
    observe(refresh: (submitted: boolean) => void): () => void;
  };
  scope?: string[];
  savePlay?(
    operation: string,
    signal: AbortSignal,
    retry: boolean,
    change?: { status: "active" | "paused"; transition: string },
  ): Promise<"confirmed" | "rejected" | "uncertain">;
  read(signal: AbortSignal): Promise<CharacterData>;
}

export class CharacterReadError extends Error {
  constructor(
    readonly reason:
      | "missing"
      | "unavailable"
      | "contract"
      | "network"
      | "integrity"
      | "decode",
  ) {
    super(reason);
  }
}
