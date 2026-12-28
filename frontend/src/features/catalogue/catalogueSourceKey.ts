import type { InjectionKey } from "vue";
import type { CatalogueSource } from "@/features/catalogue/ports/catalogueSource";
export const catalogueSourceKey: InjectionKey<CatalogueSource> =
  Symbol("CatalogueSource");
