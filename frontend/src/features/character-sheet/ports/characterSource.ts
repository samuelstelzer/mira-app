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

export interface CharacterData {
  training?: Training;
  classOptions?: readonly ClassDie[];
  origin?: OriginChoice;
  originOptions?: readonly OriginOption[];
  itemOptions?: {
    stackable: boolean;
    id: string;
    origin: "homebrew" | "compendium";
    edition?: string;
    name: { de: string; en?: string };
    basis: string;
  }[];
  name: string;
  inventory: {
    equipmentBasis?: string;
    attuned?: boolean;
    id: string;
    quantity: number;
    basis?: string;
    definitionId?: string;
    localName?: string;
    name?: { de: string; en?: string };
  }[];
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
  inventory?: CharacterData["inventory"];
  itemOptions?: CharacterData["itemOptions"];
  equipment?: Pick<CharacterInput, "items" | "itemDefinitions"> & {
    species?: CharacterInput["species"];
    rules: Pick<CharacterInput["rules"], "armorClass" | "abilityScoreMaximum">;
  };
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
export interface CountDraft {
  individual?: {
    name: { de: string; en?: string };
    origin: "compendium" | "homebrew";
    edition?: string;
  };
  definitionId?: string;
  item: string;
  basis: string;
  before: number;
  input: string;
  operation?: string;
  rejection?: "invalid" | "unavailable" | "conflict";
}
export interface EquipmentDraft {
  armor?: boolean;
  item: string;
  basis: string;
  equipped: boolean;
  before: number;
  operation?: string;
  rejection?: "invalid" | "unavailable" | "conflict";
}
export interface CharacterSource {
  correction?: CorrectionSource;
  damage?: DamageSource;
  create?: (input: FirstSaveInput) => Promise<void>;
  equipment?: {
    load(
      slot: "equipment" | "armor",
    ): EquipmentDraft[] | Promise<EquipmentDraft[]>;
    store(
      item: string,
      previous: EquipmentDraft | undefined,
      next: EquipmentDraft | undefined,
    ): void | Promise<void>;
    observe(change: () => void): () => void;
    submit(
      command: {
        item: string;
        basis: string;
        equipped: boolean;
        operation: string;
      },
      signal: AbortSignal,
      slot: "equipment" | "armor",
    ): Promise<"saved" | "invalid" | "unavailable" | "conflict">;
  };
  counts?: {
    load(): CountDraft[] | Promise<CountDraft[]>;
    store(
      item: string,
      previous: CountDraft | undefined,
      next: CountDraft | undefined,
    ): void | Promise<void>;
    observe(change: () => void): () => void;
    submit(
      command: {
        item: string;
        draftKey?: string;
        basis: string;
        operation: string;
      } & ({ total: number } | { amount: number; definitionId: string }),
      signal: AbortSignal,
    ): Promise<
      | "saved"
      | { outcome: "saved"; item: string }
      | "invalid"
      | "unavailable"
      | "conflict"
    >;
  };
  scope?: string[];
  read(signal: AbortSignal): Promise<CharacterData | PartialCharacterData>;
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
