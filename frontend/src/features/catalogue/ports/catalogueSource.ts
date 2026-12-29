export type Category = "spell" | "class";
export type CatalogueData =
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
    target: Category | { query: string } | undefined,
    signal: AbortSignal,
  ): Promise<CatalogueData>;
}
export class CatalogueReadError extends Error {
  readonly reason: "network" | "contract";
  constructor(reason: "network" | "contract") {
    super(reason);
    this.reason = reason;
  }
}
