import type { Ability } from "@mira/character-mechanics";
import type {
  CharacterSheetViewModel,
  ArmorDetails,
} from "./characterSheetViewModel";

interface Value {
  readonly value: number;
}
interface AbilityResult {
  score: Value;
  modifier: Value;
}
interface Overview {
  level: Value;
  armorClass: Value | ArmorDetails;
  initiativeBonus: Value;
  speedFeet: Value;
  maxHitPoints: Value | undefined;
  bloodied: boolean;
  abilities: Record<Ability, AbilityResult>;
}

function ability({ score, modifier }: AbilityResult) {
  return { score: score.value, modifier: modifier.value };
}

export function mapCharacterSheet(
  {
    abilities,
    level,
    armorClass,
    initiativeBonus,
    speedFeet,
    maxHitPoints,
    bloodied,
  }: Overview,
  {
    name,
    input,
    portraitUrl,
    illustrationUrl,
  }: {
    input: { health?: { current?: number; temporary?: number } };
    name: string;
    portraitUrl?: string;
    illustrationUrl?: string;
  },
): CharacterSheetViewModel {
  return {
    name,
    portraitUrl,
    illustrationUrl,
    level: level.value,
    armorClass: armorClass.value,
    armorDetails:
      "adjustment" in armorClass && armorClass.adjustment
        ? armorClass
        : undefined,
    initiativeBonus: initiativeBonus.value,
    speedFeet: speedFeet.value,
    maxHitPoints: maxHitPoints?.value,
    currentHitPoints: input.health?.current,
    temporaryHitPoints: input.health?.temporary,
    bloodied,
    abilities: {
      strength: ability(abilities.strength),
      dexterity: ability(abilities.dexterity),
      constitution: ability(abilities.constitution),
      intelligence: ability(abilities.intelligence),
      wisdom: ability(abilities.wisdom),
      charisma: ability(abilities.charisma),
    },
  };
}
