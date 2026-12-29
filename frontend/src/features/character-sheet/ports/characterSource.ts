import type { CharacterInput } from "@mira/character-mechanics";

export interface CharacterData {
  name: string;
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
