import { CatalogueReadError } from "@/features/catalogue/ports/catalogueSource";
import { computed, inject } from "vue";
import { useQuery } from "@pinia/colada";
import { catalogueSourceKey } from "@/features/catalogue/catalogueSourceKey";
import { publishedRuleQuery } from "@/features/catalogue/publishedRuleQuery";
export function usePublishedRule(id: string) {
  const source = inject(catalogueSourceKey);
  if (!source) throw new Error("Missing CatalogueSource");
  const { data, error, isLoading, refetch } = useQuery(
    publishedRuleQuery(source, id),
  );
  async function retry() {
    if (!isLoading.value) await refetch();
  }
  const failure = computed(() =>
    error.value instanceof CatalogueReadError ? error.value.reason : "network",
  );
  return { data, error, failure, isLoading, retry };
}
