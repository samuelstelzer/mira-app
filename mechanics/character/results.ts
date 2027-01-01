import type { Ability } from "@mira/creature-mechanics";
export interface Source {
  readonly hitPointBonus?: "once" | "perLevel";
  readonly baseAbility?: Ability;
  readonly definitionId?: string;
  readonly itemId?: string;
  readonly resultId?: string;
  readonly levelId?: string;
  readonly choiceId?: string;
}
export interface Step {
  readonly operation:
    | "base"
    | "add"
    | "minimum"
    | "maximum"
    | "modifier"
    | "hitDieMaximum"
    | "fixed"
    | "roll"
    | "adjustment"
    | "previous";
  readonly value: number;
  readonly source: Source;
  readonly maximum?: number;
}
export interface Calculation {
  readonly id: string;
  readonly value: number;
  readonly steps: readonly Step[];
  readonly inactive: readonly Step[];
}
export function result(
  id: string,
  value: number,
  steps: readonly Step[],
  inactive: readonly Step[] = [],
): Calculation {
  return { id, value, steps, inactive };
}
