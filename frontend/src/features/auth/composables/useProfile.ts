import { inject, onUnmounted } from "vue";
import { useQuery, useQueryCache } from "@pinia/colada";
import { profileSourceKey } from "@/features/auth/profileSourceKey";
import { profileQuery } from "@/features/auth/profileQuery";

export function useProfile() {
  const source = inject(profileSourceKey);
  if (!source) throw Error("ProfileSource wurde nicht bereitgestellt.");
  const options = profileQuery(source);
  const cache = useQueryCache();
  const { data, error, isLoading, refetch } = useQuery(options);
  onUnmounted(() => {
    const entry = cache.get(options.key);
    if (entry) {
      cache.cancel(entry);
      cache.remove(entry);
    }
  });
  return { profile: data, error, isLoading, retry: refetch };
}
