import type { CharacterInput } from "@mira/character-mechanics";

type Gap = "unknown" | "disputed" | "restricted";
type Requirement = "required" | "notRequired" | Gap;
type ComponentText = { de: string; en?: string };
interface SpellComponents {
  verbal: Requirement;
  somatic: Requirement;
  material:
    | { status: "notRequired" | Gap }
    | {
        status: "required";
        name: ComponentText;
        minimumValue: { goldPieces: number } | { status: "notRequired" | Gap };
        consumption: "consumed" | "retained" | Gap;
      };
  displayWording?: ComponentText;
}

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
    components?: SpellComponents;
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
