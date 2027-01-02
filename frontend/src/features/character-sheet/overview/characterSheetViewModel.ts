export const abilityNames = [
  "strength",
  "dexterity",
  "constitution",
  "intelligence",
  "wisdom",
  "charisma",
] as const;

export type Abilities = Record<
  (typeof abilityNames)[number],
  { score: number; modifier: number }
>;

export interface ArmorDetails {
  calculated: number;
  steps: readonly { value: number }[];
  adjustment?: { kind: "modifier" | "total"; value: number; source?: string };
  value: number;
}
export interface CharacterSheetViewModel {
  armorDetails?: ArmorDetails;
  name: string;
  portraitUrl?: string;
  illustrationUrl?: string;
  level: number;
  armorClass: number;
  initiativeBonus: number;
  speedFeet: number;
  abilities: Abilities;
  maxHitPoints?: number;
  currentHitPoints?: number;
  temporaryHitPoints?: number;
  bloodied: boolean;
}
