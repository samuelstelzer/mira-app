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

type PropertyText = ComponentText | Gap | "none";
interface SpellProperties {
  castingTime: PropertyText;
  range: PropertyText;
  area: PropertyText;
  duration: PropertyText;
  concentration: boolean | Gap;
  ritual: boolean | Gap;
  restrictions: PropertyText;
  description: PropertyText;
  conditions: PropertyText;
  attackType: PropertyText;
  damageTypes: PropertyText;
  healing: PropertyText;
  formula: PropertyText;
  scaling: PropertyText;
  table?: {
    caption: ComponentText;
    labelHeading: ComponentText;
    valueHeading: ComponentText;
    rows: { label: ComponentText; value: ComponentText }[];
  };
}

export interface CharacterData {
  name: string;
  spells?: ((
    | { classId: string; acquisitionId?: never }
    | { classId?: never; acquisitionId: string }
  ) & {
    favorite?: boolean;
    grantKey: string;
    spellId: string;
    prepared: boolean;
    sourceName: { de: string; en?: string };
    name: { de: string; en?: string };
    rank?: number;
    components?: SpellComponents;
    properties?: SpellProperties;
    school?: { de: string; en?: string };
    sources: {
      material?: {
        kind: "original" | "correction";
        wordingEn: string;
        publishedTranslationDe?: string;
        clarificationEn?: string;
        editorialTranslationDe?: string;
        summary?: ComponentText;
        conclusion?: ComponentText;
      };
      publication: {
        year: number;
        translations: Partial<
          Record<
            "de" | "en",
            { name: string; abbreviation: string; revision?: string }
          >
        >;
      };
      locations: Partial<
        Record<"de" | "en", { page?: number; section?: string; url?: string }>
      >;
    }[];
    edition: string;
  })[];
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
