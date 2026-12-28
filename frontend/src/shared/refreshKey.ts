import type { InjectionKey, Ref } from "vue";

// Identity changes on each successful read, even within the same millisecond.
export const refreshKey: InjectionKey<{
  snapshot: () => object;
  locale: Readonly<Ref<string>>;
}> = Symbol("refresh");
