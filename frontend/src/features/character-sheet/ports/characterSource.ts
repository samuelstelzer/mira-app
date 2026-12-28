import type { CharacterInput } from "@mira/character-mechanics";

export interface DamageSource {
  reserve(): void;
  load(): Promise<string | undefined>;
  save(draft: string | undefined): Promise<void>;
}

export interface CharacterData {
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

export interface CharacterSource {
  damage?: DamageSource;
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
