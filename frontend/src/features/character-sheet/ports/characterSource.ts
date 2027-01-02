import type {
  CharacterInput,
  ClassDie,
  Specialization,
  LevelEntry,
  OriginChoice,
  OriginOption,
  Training,
  TrainingEdit,
} from "@mira/character-mechanics";

export interface DamageSource {
  reserve(): void;
  load(): Promise<string | undefined>;
  save(draft: string | undefined, submitted?: boolean): Promise<void>;
}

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
  training?: Training;
  classOptions?: readonly ClassDie[];
  origin?: OriginChoice;
  originOptions?: readonly OriginOption[];
  play?: {
    slotVersion?: string;
    operation: string;
    number: number;
    pendingEnd?: number;
    rejectedEnd?: number;
    finishResult?: {
      number: number;
      chosen: number;
      endedAt: number;
      confirmed: boolean;
    };
    finishConflict?: string;
    finished?: {
      number: number;
      startedAt: number;
      endedAt: number;
      playedMs: number;
      boundaries: number[];
    };
    timing?: {
      timeline?: { observedAt: number; boundaries: number[] };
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
    name: { de: string; en?: string } | { de?: never; en: string };
    rank: number;
    edition: string;
  }[];
  input: CharacterInput;
  portraitUrl?: string;
  illustrationUrl?: string;
}

export interface PartialCharacterData {
  play?: never;
  recordedMaximum?: number;
  health?: CharacterInput["health"];
  training?: Training;
  classOptions?: readonly ClassDie[];
  origin?: OriginChoice;
  originOptions?: readonly OriginOption[];
  gainRule?: CharacterInput["rules"]["hitPoints"];
  kind: "partial";
  levels?: (LevelEntry & {
    specialization?: Specialization;
    feat?: {
      id: string;
      featId: string;
      abilityScoreIncrease: Partial<CharacterInput["baseAbilities"]>;
    };
  })[];
  name: string;
  baseAbilities: Partial<CharacterInput["baseAbilities"]>;
  initiative: CharacterInput["rules"]["initiative"]["ability"];
  edition: string;
}
export interface FirstSaveInput {
  recordedMaximum?: number;
  language?: string;
  levels?: LevelEntry[];
  name: string;
  baseAbilities: Partial<CharacterInput["baseAbilities"]>;
  ruleSet: string;
  version: string;
}
export type CorrectionInput = {
  operation: string;
  basis: string;
  change:
    | {
        kind: "gain";
        level: {
          id: string;
          classId: string;
          hitPointMethod?: "fixed";
          hitPointRoll: number;
        };
      }
    | {
        kind: "levels";
        levels: LevelEntry[];
        specialization?: Specialization;
        increase?: {
          levelId: string;
          values: Partial<CharacterInput["baseAbilities"]>;
        };
      }
    | { kind: "training"; edit: TrainingEdit }
    | { kind: "origin"; choice: OriginChoice }
    | {
        kind: "scores";
        armorAdjustment?: CharacterInput["armorAdjustment"] | null;
        baseAbilities: Partial<CharacterInput["baseAbilities"]>;
      };
};
export interface CorrectionSource extends DamageSource {
  basis: string;
  operation(): string;
  submit(
    input: CorrectionInput,
  ): Promise<"saved" | "invalid" | "conflict" | "unknown" | "blocked">;
}
export interface CharacterSource {
  correction?: CorrectionSource;
  observeCorrections?(notify: (pending: boolean) => void): () => void;
  damage?: DamageSource;
  create?: (input: FirstSaveInput) => Promise<void>;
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
  read(signal: AbortSignal): Promise<CharacterData | PartialCharacterData>;
  discardConflict?(marker: string): void;
  savePlay?(
    operation: string,
    signal: AbortSignal,
    retry: boolean,
    change?: {
      status: "active" | "paused";
      transition: string;
      endedAt?: number;
    },
  ): Promise<"confirmed" | "rejected" | "uncertain">;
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
