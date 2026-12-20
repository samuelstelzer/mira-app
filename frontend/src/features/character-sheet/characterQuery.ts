import { defineQueryOptions } from "@pinia/colada";
import {
  CharacterReadError,
  type CharacterSource,
} from "@/features/character-sheet/ports/characterSource";

export function characterQuery(source: CharacterSource) {
  return defineQueryOptions({
    key: ["character"],
    query: ({ signal }) =>
      source.read(signal).catch((error: unknown) => {
        // A confirmed absence replaces any cached character, even if a later retry fails.
        if (error instanceof CharacterReadError && error.reason === "missing")
          return null;
        throw error;
      }),
    // Beim erneuten Öffnen zählt stets der aktuelle Datenbankstand.
    staleTime: 60_000,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });
}
