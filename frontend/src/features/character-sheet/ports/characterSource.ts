import type { CharacterInput } from "@mira/character-mechanics";

export interface CharacterData {
  name: string;
  spells?: {
    classId: string;
    grantKey: string;
    spellId: string;
    prepared: boolean;
    className: { de: string; en?: string };
    name: { de: string; en?: string };
    rank?: number;
    school?: { de: string; en?: string };
    sources: {
      publication: {
        year: number;
        translations: Partial<
          Record<"de" | "en", { name: string; abbreviation: string }>
        >;
      };
      locations: Partial<
        Record<"de" | "en", { page?: number; section?: string; url?: string }>
      >;
    }[];
    edition: string;
  }[];
  input: CharacterInput;
  portraitUrl?: string;
  illustrationUrl?: string;
}

export interface CharacterSource {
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
