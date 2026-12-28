import { defineQueryOptions } from "@pinia/colada";
import { CharacterReadError } from "@/features/character-sheet/ports/characterSource";

export const characterKey = ["character"] as const;

export function characterQuery<T>(read: (signal: AbortSignal) => Promise<T>) {
  return defineQueryOptions({
    key: characterKey,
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
}
