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

export interface PreviewChoice {
  rank: number;
  cost: "free" | "slot";
}
export interface SpellPreviewModel {
  minimum: number;
  allowsSlot: boolean;
  allowsFree: boolean;
  calculate: (
    rank: number,
    cost: PreviewChoice["cost"],
  ) => PreviewChoice & {
    dice: number;
    sides: number;
    bonus: number;
    reason?:
      | "noCapacity"
      | "rankForbidden"
      | "levelRequired"
      | "notPrepared"
      | "unknownCost";
  };
}
export interface SpellRowViewModel {
  key: string;
  spellId: string;
  classId?: string;
  acquisitionId?: string;
  favorite?: boolean;
  casting?: {
    ability: string;
    allowsSlot: boolean;
    preview?: SpellPreviewModel;
    statistic?: "attack" | "save";
    score?: number;
    available?: boolean;
    reason?:
      | "levelRequired"
      | "notPrepared"
      | "rankForbidden"
      | "noCapacity"
      | "unknownCost";
    levelFrom: number;
    rankMaximum: number;
    usesPerLongRest?: number;
    slots: Readonly<Partial<Record<number, number>>>;
  };
  grantKey: string;
  name: { de: string; en?: string };
  sourceName: { de: string; en?: string };
  edition: string;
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
  prepared: boolean;
}
