import { defineQueryOptions } from "@pinia/colada";
import type { CharacterSource } from "./characterSource";

export function characterQuery(source: CharacterSource) {
  return defineQueryOptions({
    key: ["character"],
    query: ({ signal }) => source.read(signal),
    // Beim erneuten Öffnen zählt stets der aktuelle Datenbankstand.
    staleTime: 0,
    refetchOnMount: true,
  });
}
