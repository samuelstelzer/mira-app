export type Category = "spell" | "class";
export type CatalogueData =
  | { kind: "categories"; categories: { id: Category; count: number }[] }
  | {
      kind: "entries";
      entries: { id: string; de: string | null; en: string | null }[];
    };
export interface CatalogueSource {
  read(
    category: Category | undefined,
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
