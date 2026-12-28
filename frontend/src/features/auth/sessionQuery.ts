import { defineQueryOptions } from "@pinia/colada";
import type { SessionSource } from "@/features/auth/ports/sessionSource";

export function sessionQuery(source: SessionSource) {
  return defineQueryOptions({
    key: ["session"],
    query: ({ signal }) => source.read(signal),
    refetchOnMount: "always",
    refetchOnWindowFocus: "always",
    refetchOnReconnect: "always",
  });
}
