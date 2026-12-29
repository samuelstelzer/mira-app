import { defineQueryOptions, useQueryCache } from "@pinia/colada";
import { CharacterReadError } from "@/features/character-sheet/ports/characterSource";

export function characterQuery<T>(
  read: (signal: AbortSignal) => Promise<T>,
  scope: string[] = [],
) {
  const cache = useQueryCache();
  const key = ["character", ...scope];
  // Colada otherwise refreshes any failed entry immediately, even before staleTime.
  const due = () => cache.get(key)?.stale ?? true;
  return {
    ...defineQueryOptions({
      key,
      query: ({ signal }) =>
        read(signal).catch((error: unknown) => {
          // A confirmed absence replaces any cached character, even if a later retry fails.
          if (error instanceof CharacterReadError && error.reason === "missing")
            return null;
          throw error;
        }),
      // Beim erneuten Öffnen zählt stets der aktuelle Datenbankstand.
      staleTime: 60_000,
      refetchOnMount: "always",
    }),
    refetchOnWindowFocus: due,
    refetchOnReconnect: due,
  };
}
