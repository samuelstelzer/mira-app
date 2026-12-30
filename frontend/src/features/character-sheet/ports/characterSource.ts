import type { CharacterInput } from "@mira/character-mechanics";

export interface CharacterData {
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
    name: { de: string; en?: string };
    rank: number;
    edition: string;
  }[];
  input: CharacterInput;
  portraitUrl?: string;
  illustrationUrl?: string;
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
