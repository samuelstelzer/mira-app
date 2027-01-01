type PropertyGap = {
  status: "unknown" | "absent" | "restricted" | "disputed" | "varies";
};
type MeasuredValue = { value: number } | PropertyGap;
interface DiceRoll {
  count: number;
  faces: 4 | 6 | 8 | 10 | 12 | 20 | 100;
  modifier: number;
}
interface CreatureProfile {
  hitPoints: { fixed: MeasuredValue; roll: DiceRoll | PropertyGap };
  initiative: { fixed: MeasuredValue; modifier: MeasuredValue };
}
interface EquipmentForm {
  name: { de: string; en: string };
  weightKg: MeasuredValue;
  costGoldPieces: MeasuredValue;
}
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

interface PublishedRuleData {
  id: string;
  category: Category;
  forms?: EquipmentForm[];
  profile?: CreatureProfile;
  de: string | null;
  en: string | null;
  edition: string;
  hitDie?: number;
  rank?: number;
  components?: SpellComponents;
  description?: Partial<Record<"de" | "en", string>>;
  editorialCredit?: string;
  related?: {
    id: string;
    edition: string;
    de: string | null;
    en: string | null;
    source: string | null;
  }[];
  sources: {
    notice?: {
      rightsHolder: string;
      license: string;
      allowCollapse?: boolean;
      de: { text: string; url?: string }[];
      en: { text: string; url?: string }[];
    };
    notes?: {
      kind: "clarification" | "summary" | "conclusion";
      credit: string;
      de: string;
      en: string;
    }[];
    publication: {
      year: number;
      revision?: string;
      translations: Partial<
        Record<"de" | "en", { name: string; abbreviation: string }>
      >;
    };
    locations: Partial<
      Record<"de" | "en", { page?: number; section?: string; url?: string }>
    >;
  }[];
}

export type Category = "spell" | "class" | "equipment" | "creature";
interface CatalogueChoice {
  id: string;
  category: Category;
  edition: string;
  conceptId: string | null;
  source: string | null;
  de: string | null;
  en: string | null;
}
export type CatalogueData =
  | { kind: "rule"; rule: PublishedRuleData }
  | {
      kind: "matches";
      entries: (CatalogueChoice & {
        matched:
          | "de"
          | "en"
          | "both"
          | {
              name: string;
              language: "de" | "en";
              kind: "alternative" | "historical";
            };
        exact: boolean;
      })[];
    }
  | { kind: "categories"; categories: { id: Category; count: number }[] }
  | {
      kind: "entries";
      entries: CatalogueChoice[];
    };
export interface CatalogueSource {
  read(
    target:
      | Category
      | { query: string }
      | { id: string; from?: "catalogue" }
      | undefined,
    signal: AbortSignal,
  ): Promise<CatalogueData>;
}
export class CatalogueReadError extends Error {
  readonly reason: "network" | "contract" | "integrity" | "unavailable";
  constructor(reason: CatalogueReadError["reason"]) {
    super(reason);
    this.reason = reason;
  }
}
