import { defineQueryOptions } from "@pinia/colada";
import type { ProfileSource } from "@/features/auth/ports/profileSource";

export function profileQuery(source: ProfileSource) {
  return defineQueryOptions({
    key: ["account-profile", source.session, crypto.randomUUID()],
    query: ({ signal }) => source.read(signal),
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}
