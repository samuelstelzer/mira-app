import type { CharacterInput } from "@mira/character-mechanics";

export interface CharacterData {
  name: string;
  inventory: {
    id: string;
    quantity: number;
    basis?: string;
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
  item: string;
  basis: string;
  before: number;
  input: string;
  operation?: string;
  rejection?: "invalid" | "unavailable" | "conflict";
}
export interface CharacterSource {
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
        basis: string;
        total: number;
        operation: string;
      },
      signal: AbortSignal,
    ): Promise<"saved" | "invalid" | "unavailable" | "conflict">;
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
