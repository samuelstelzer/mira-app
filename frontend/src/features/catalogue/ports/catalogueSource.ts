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
  category: "spell" | "class";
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
}

export type Category = "spell" | "class";
export type CatalogueData =
  | { kind: "rule"; rule: PublishedRuleData }
  | {
      kind: "matches";
      entries: {
        id: string;
        category: Category;
        edition: string;
        conceptId: string | null;
        source: string | null;
        de: string | null;
        en: string | null;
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
      }[];
    }
  | { kind: "categories"; categories: { id: Category; count: number }[] }
  | {
      kind: "entries";
      entries: { id: string; de: string | null; en: string | null }[];
    };
export interface CatalogueSource {
  read(
    target: Category | { query: string } | { id: string } | undefined,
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
