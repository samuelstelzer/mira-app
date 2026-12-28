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

export interface SpellRowViewModel {
  key: string;
  spellId: string;
  classId: string;
  grantKey: string;
  name: { de: string; en?: string };
  className: { de: string; en?: string };
  edition: string;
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
  prepared: boolean;
}
