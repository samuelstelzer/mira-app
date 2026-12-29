import { defineStore } from "pinia";
import { reactive } from "vue";

// Forward remounts the detail. All variants of one visit share the latest
// choice, but no rule content survives the return to search.
export const useReadingLanguageStore = defineStore("reading-language", () => {
  const choices = reactive(new Map<string, "de" | "en">());
  return { choices };
});
