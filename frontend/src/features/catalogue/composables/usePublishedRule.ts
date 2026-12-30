import { CatalogueReadError } from "@/features/catalogue/ports/catalogueSource";
import { computed, inject, ref, shallowRef, watch } from "vue";
import { useQuery } from "@pinia/colada";
import { catalogueSourceKey } from "@/features/catalogue/catalogueSourceKey";
import { publishedRuleQuery } from "@/features/catalogue/publishedRuleQuery";
export function usePublishedRule(
  current: () => string,
  open: (id: string) => void,
  catalogue: boolean,
) {
  const source = inject(catalogueSourceKey);
  if (!source) throw new Error("Missing CatalogueSource");
  const target = ref(current());
  const {
    data: response,
    error,
    isLoading,
    refetch,
  } = useQuery(() => publishedRuleQuery(source, target.value, catalogue));
  // Keep the last confirmed detail mounted while the candidate is in flight.
  const data = shallowRef<typeof response.value>();
  // Only this mounted reading session may recover a visited variant offline.
  const visited = new Map<string, NonNullable<typeof response.value>>();
  const switching = computed(() => target.value !== current());
  watch(
    current,
    (id) => {
      target.value = id;
      data.value = response.value?.id === id ? response.value : undefined;
    },
    { flush: "sync" },
  );
  watch(
    response,
    (rule) => {
      if (!rule || rule.id !== target.value) return;
      visited.set(rule.id, rule);
      if (switching.value) open(rule.id);
      else data.value = rule;
    },
    { immediate: true },
  );
  function choose(id: string) {
    if (isLoading.value || !data.value?.related?.some((item) => item.id === id))
      return;
    if (target.value === id) void retry();
    else target.value = id;
  }
  async function retry() {
    if (!isLoading.value) await refetch();
  }
  const failure = computed(() =>
    error.value instanceof CatalogueReadError ? error.value.reason : "network",
  );
  // Back can select the same failed target without changing the query key.
  watch([error, switching], ([problem, pendingSwitch]) => {
    if (!problem) return;
    if (failure.value !== "network") visited.delete(target.value);
    if (!pendingSwitch) data.value = visited.get(current());
  });
  return { data, error, failure, isLoading, retry, switching, choose, target };
}
