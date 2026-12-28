export interface SpellRowViewModel {
  key: string;
  spellId: string;
  classId: string;
  grantKey: string;
  name: { de: string; en?: string };
  className: { de: string; en?: string };
  edition: string;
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
  prepared: boolean;
}
