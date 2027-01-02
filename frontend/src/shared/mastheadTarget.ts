import type { InjectionKey, Ref } from "vue";

// Each frame owns its target, including isolated examples and embedded views.
export const mastheadTarget: InjectionKey<Readonly<Ref<HTMLElement | null>>> =
  Symbol("mastheadTarget");
