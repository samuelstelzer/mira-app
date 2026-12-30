import { CatalogueReadError, type CatalogueSource } from "@/features/catalogue";
import { fetchCatalogue } from "@/app/api/catalogue";
import { InvalidResponse } from "@/app/api/validation";
import { fetchPublishedRule } from "@/app/api/publishedRule";
export const catalogueAdapter: CatalogueSource = {
  async read(target, signal) {
    try {
      if (typeof target === "object" && "id" in target) {
        const rule = await fetchPublishedRule(target.id, signal, target.from);
        if (rule === 404 || rule === 500)
          throw new CatalogueReadError(
            rule === 404 ? "unavailable" : "integrity",
          );
        return { kind: "rule", rule };
      }
      const result = await fetchCatalogue(target, signal);
      if (result.matches) return { kind: "matches", entries: result.matches };
      if (result.entries) return { kind: "entries", entries: result.entries };
      return { kind: "categories", categories: result.categories };
    } catch (error) {
      if (signal.aborted || error instanceof CatalogueReadError) throw error;
      throw new CatalogueReadError(
        error instanceof InvalidResponse || error instanceof SyntaxError
          ? "contract"
          : "network",
      );
    }
  },
};
