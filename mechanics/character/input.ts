import type { Specialization } from "./levels.ts";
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
  readonly specialization?: Specialization;
  readonly id: string;
  readonly classId: string;
  readonly feat?: Achievement;
}

interface ItemDefinition {
  readonly id: string;
  readonly armorClass?: ArmorClassParameters;
  readonly armorClassBonus?: number;
  readonly constitutionBonus?: number;
  readonly speedBonusFeet?: number;
}

export type SlotTable = readonly {
  readonly levelFrom: number;
  readonly value: Readonly<Partial<Record<string, number>>>;
}[];
export type CastingGrant = {
  readonly sourceId: string;
  readonly classId: string;
  readonly levelFrom: number;
  readonly spellSlots: SlotTable;
} & (
  | {
      readonly mechanic: "spellcasting";
      readonly casterLevelContribution: {
        readonly divisor: number;
        readonly rounding: "up" | "down";
      };
    }
  | { readonly mechanic: "pactMagic" }
);

export interface CharacterInput {
  readonly armorAdjustment?: {
    readonly kind: "total" | "modifier";
    readonly value: number;
    readonly source?: string;
  };
  readonly health?: {
    readonly current?: number;
    readonly temporary?: number;
    readonly temporaryExpiry?: "shortRest" | "longRest";
  };
  readonly hitPointBonus?: {
    readonly once?: number;
    readonly perLevel?: number;
  };
  readonly casting?: readonly CastingGrant[];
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
      readonly hitPointMethod?: never;
      readonly hitPointRoll?: never;
      readonly hitPointRollAdjustment?: never;
    },
    ...(Level & {
      readonly hitPointMethod?: "fixed";
      readonly hitPointRoll: number | "unknown";
      readonly hitPointRollAdjustment: number | "unknown";
    })[],
  ];
  readonly classes: readonly { readonly id: string; readonly hitDie: number }[];
  readonly rules: {
    readonly multiclassSpellSlots?: SlotTable;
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
