import { CatalogueReadError, type CatalogueSource } from "@/features/catalogue";
import { fetchCatalogue } from "@/app/api/catalogue";
import { InvalidResponse } from "@/app/api/validation";
export const catalogueAdapter: CatalogueSource = {
  async read(target, signal) {
    try {
      const result = await fetchCatalogue(target, signal);
      if (result.matches) return { kind: "matches", entries: result.matches };
      if (result.entries) return { kind: "entries", entries: result.entries };
      return { kind: "categories", categories: result.categories };
    } catch (error) {
      if (signal.aborted) throw error;
      throw new CatalogueReadError(
        error instanceof InvalidResponse || error instanceof SyntaxError
          ? "contract"
          : "network",
      );
    }
  },
};
