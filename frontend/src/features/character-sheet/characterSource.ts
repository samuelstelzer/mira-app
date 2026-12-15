import type { InjectionKey } from "vue";

export const abilityNames = [
  "strength",
  "dexterity",
  "constitution",
  "intelligence",
  "wisdom",
  "charisma",
] as const;
export type Abilities = Record<(typeof abilityNames)[number], number>;

export interface Character {
  name: string;
  level: number;
  armorClass: number;
  initiativeBonus: number;
  speedFeet: number;
  abilities: Abilities;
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
