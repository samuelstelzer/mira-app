import { inject } from "vue";
import { useQuery } from "@pinia/colada";
import { catalogueSourceKey } from "@/features/catalogue/catalogueSourceKey";
import { catalogueQuery } from "@/features/catalogue/catalogueQuery";
import type { Category } from "@/features/catalogue/ports/catalogueSource";
export function useCatalogue(category?: Category) {
  const source = inject(catalogueSourceKey);
  if (!source) throw new Error("Missing CatalogueSource");
  const { data, error, isLoading, refetch } = useQuery(
    catalogueQuery(source, category),
  );
  async function retry() {
    if (!isLoading.value) await refetch();
  }
  return { data, error, isLoading, retry };
}
