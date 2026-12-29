import { defineQueryOptions } from "@pinia/colada";
import type { CatalogueSource } from "@/features/catalogue/ports/catalogueSource";
export function nameSearchQuery(
  source: CatalogueSource,
  query: string,
  edit: number,
) {
  return defineQueryOptions({
    // A previous request may still be pending when the reader retypes the same name.
    key: ["name-search", query, edit],
    enabled: query.length > 0,
    query: async ({ signal }) => {
      const result = await source.read({ query }, signal);
      if (result.kind !== "matches") throw new Error("Expected name matches");
      return result.entries;
    },
    refetchOnMount: "always",
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    gcTime: 0,
  });
}
