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

export interface PartialCharacterData {
  kind: "partial";
  name: string;
  baseAbilities: Partial<CharacterInput["baseAbilities"]>;
  initiative: CharacterInput["rules"]["initiative"]["ability"];
  edition: string;
}
export interface FirstSaveInput {
  name: string;
  baseAbilities: Partial<CharacterInput["baseAbilities"]>;
  ruleSet: string;
  version: string;
}
export interface CharacterSource {
  damage?: DamageSource;
  create?: (input: FirstSaveInput) => Promise<void>;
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
