import type { InjectionKey } from "vue";

export interface Character {
  name: string;
  level: number;
  currentHitPoints: number | null;
  maxHitPoints: number;
}

export interface CharacterSource {
  read(signal: AbortSignal): Promise<Character>;
}

export class CharacterReadError extends Error {
  constructor(readonly reason: "missing" | "unavailable" | "contract") {
    super(reason);
  }
}

export const characterSourceKey: InjectionKey<CharacterSource> =
  Symbol("CharacterSource");
