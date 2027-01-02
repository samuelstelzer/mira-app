import { inject } from "vue";
import { useQuery } from "@pinia/colada";
import { catalogueSourceKey } from "@/features/catalogue/catalogueSourceKey";
import { catalogueQuery } from "@/features/catalogue/catalogueQuery";
import type { Category } from "@/features/catalogue/ports/catalogueSource";
export function useCatalogue(
  category?: Category,
  enabled: () => boolean = () => true,
) {
  const source = inject(catalogueSourceKey);
  if (!source) throw new Error("Missing CatalogueSource");
  const { data, error, isLoading, refetch } = useQuery(() => ({
    ...catalogueQuery(source, category),
    enabled: enabled(),
  }));
  async function retry() {
    if (!isLoading.value) await refetch();
  }
  return { data, error, isLoading, retry };
}
