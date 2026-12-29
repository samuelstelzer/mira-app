import { defineQueryOptions } from "@pinia/colada";
import {
  CatalogueReadError,
  type CatalogueSource,
} from "@/features/catalogue/ports/catalogueSource";
export function publishedRuleQuery(source: CatalogueSource, id: string) {
  return defineQueryOptions({
    key: ["published-rule", id],
    query: async ({ signal }) => {
      const result = await source.read({ id }, signal);
      if (result.kind !== "rule" || result.rule.id !== id)
        throw new CatalogueReadError("contract");
      return result.rule;
    },
    refetchOnMount: "always",
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    gcTime: 0,
  });
}
