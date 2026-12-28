import { defineQueryOptions } from "@pinia/colada";
import type {
  CatalogueSource,
  Category,
} from "@/features/catalogue/ports/catalogueSource";
export function catalogueQuery(source: CatalogueSource, category?: Category) {
  return defineQueryOptions({
    key: ["catalogue", category ?? "overview"],
    query: ({ signal }) => source.read(category, signal),
    refetchOnMount: "always",
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    gcTime: 0,
  });
}
