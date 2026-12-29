import { defineQueryOptions } from "@pinia/colada";
import { CharacterReadError } from "@/features/character-sheet/ports/characterSource";

export function characterQuery<T>(
  read: (signal: AbortSignal) => Promise<T>,
  scope: string[] = [],
) {
  const active = defineQueryOptions({
    key: ["character", ...scope],
    query: ({ signal }) =>
      read(signal).catch((error: unknown) => {
        // A confirmed absence replaces any cached character, even if a later retry fails.
        if (error instanceof CharacterReadError && error.reason === "missing")
          return null;
        throw error;
      }),
    refetchOnMount: "always",
    refetchOnWindowFocus: "always",
    refetchOnReconnect: "always",
  });
  // The detached view must wait for a fresh read before it can return.
  const covered = defineQueryOptions({
    ...active,
    key: [...active.key, "covered"],
    enabled: false,
  });
  return { active, covered };
}
