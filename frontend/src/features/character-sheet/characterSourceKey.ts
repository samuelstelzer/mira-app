import type { InjectionKey } from "vue";
import type { CharacterSource } from "@/features/character-sheet/ports/characterSource";
export const characterSourceKey: InjectionKey<CharacterSource> =
  Symbol("CharacterSource");
