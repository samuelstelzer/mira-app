import { computed, inject, ref, watch } from "vue";
import { useQuery } from "@pinia/colada";
import { catalogueSourceKey } from "@/features/catalogue/catalogueSourceKey";
import { nameSearchQuery } from "@/features/catalogue/nameSearchQuery";

export function useNameSearch(initial = "") {
  const source = inject(catalogueSourceKey);
  if (!source) throw new Error("Missing CatalogueSource");
  const input = ref(initial);
  const query = computed(() => input.value.trim());
  const edit = ref(0);
  watch(query, () => edit.value++, { flush: "sync" });
  const { data, error, isLoading, refetch } = useQuery(() =>
    nameSearchQuery(source, query.value, edit.value),
  );
  async function retry() {
    if (query.value && !isLoading.value) await refetch();
  }
  return { input, query, data, error, isLoading, retry };
}
