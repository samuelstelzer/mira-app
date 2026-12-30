import type {
  Ability,
  AbilityScores,
  ArmorClassParameters,
} from "@mira/creature-mechanics";

interface Achievement {
  readonly id: string;
  readonly featId: string;
  readonly abilityScoreIncrease: Partial<AbilityScores>;
}
interface Level {
  readonly id: string;
  readonly classId: string;
  readonly feat?: Achievement;
}

interface ItemDefinition {
  readonly id: string;
  readonly armorClass?: ArmorClassParameters;
  readonly armorClassBonus?: number;
  readonly speedBonusFeet?: number;
}

export type SpellSource = { readonly grantKey: string } & (
  | { readonly type: "class"; readonly classId: string }
  | { readonly type: "feat"; readonly acquisitionId: string }
);
type Table<T> = readonly { readonly levelFrom: number; readonly value: T }[];
export type Slots = Readonly<Partial<Record<number, number>>>;
export interface Casting {
  readonly proficiency: {
    readonly id: string;
    readonly progression: Table<number>;
  };
  readonly slots?: {
    readonly classId: string;
    readonly spellSlots: Table<Slots>;
  };
  readonly grants: readonly {
    readonly source: SpellSource;
    readonly spellId: string;
    readonly ability: Ability;
    readonly prepared: boolean;
    readonly rank?: number;
    readonly statistic?: "attack" | "save";
    readonly levelFrom: number;
    readonly rankMaximum: number;
    readonly slotAlternative?: boolean;
    /** Validated integer parameters. Counts are positive and scale safely through rank nine. */
    readonly rankDice?: {
      readonly base: number;
      readonly perRank: number;
      readonly sides: number;
      readonly bonus: number;
    };
  }[];
}
export interface CharacterInput {
  readonly casting?: Casting;
  readonly baseAbilities: AbilityScores;
  readonly creationRules: "2014" | "2024";
  readonly species: {
    readonly id: string;
    readonly speedFeet: number;
    readonly abilityScoreIncrease?: Partial<AbilityScores>;
  };
  readonly background: {
    readonly id: string;
    readonly abilityScoreIncrease: Partial<AbilityScores>;
  };
  readonly levels: readonly [
    Level & {
      readonly hitPointRoll?: never;
      readonly hitPointRollAdjustment?: never;
    },
    ...(Level & {
      readonly hitPointRoll: number;
      readonly hitPointRollAdjustment: number;
    })[],
  ];
  readonly classes: readonly { readonly id: string; readonly hitDie: number }[];
  readonly rules: {
    readonly abilityScoreMaximum: {
      readonly id: string;
      readonly default: number;
      readonly abilities?: Partial<AbilityScores>;
    };
    readonly hitPoints: {
      readonly id: string;
      readonly firstLevel: "hitDieMaximum";
      readonly ability: Ability;
      readonly gainMinimum: number;
    };
    readonly armorClass: {
      readonly id: string;
      readonly unarmored: ArmorClassParameters;
    };
    readonly initiative: { readonly id: string; readonly ability: Ability };
  };
  readonly itemDefinitions: readonly ItemDefinition[];
  readonly items: readonly {
    readonly id: string;
    readonly definitionId: string;
    readonly equipped: boolean;
  }[];
}
