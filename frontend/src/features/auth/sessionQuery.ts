import { defineQueryOptions } from "@pinia/colada";
import type { SessionSource } from "@/features/auth/ports/sessionSource";

export function sessionQuery(source: SessionSource, enabled: boolean) {
  return defineQueryOptions({
    key: ["session"],
    enabled,
    query: ({ signal }) => source.read(signal),
    refetchOnMount: "always",
    refetchOnWindowFocus: "always",
    refetchOnReconnect: "always",
  });
}
