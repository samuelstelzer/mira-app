import type { CharacterInput } from "@mira/character-mechanics";

export interface CharacterData {
  name: string;
  inventory: {
    id: string;
    quantity: number;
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

export interface CharacterSource {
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
