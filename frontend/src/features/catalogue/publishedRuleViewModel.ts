import type { CreatureProfile, EquipmentForm } from "./propertyViewModel";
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

export interface PublishedRule {
  category: "spell" | "class" | "equipment" | "creature";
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
      translations: Partial<Record<"de" | "en", { name: string }>>;
    };
    locations: Partial<
      Record<"de" | "en", { page?: number; section?: string; url?: string }>
    >;
  }[];
}
