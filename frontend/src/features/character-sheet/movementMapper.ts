import type { MovementViewModel } from "./movementViewModel";

interface Contribution {
  readonly value: number;
  readonly source: { readonly itemId?: string; readonly definitionId?: string };
}

export function mapMovement(
  {
    steps: [base, ...active],
    inactive,
  }: {
    steps: readonly Contribution[];
    inactive: readonly Contribution[];
  },
  {
    bootsDefinitionId,
    flyingFeet,
  }: { bootsDefinitionId?: string; flyingFeet?: number },
): MovementViewModel {
  if (!base) throw new RangeError("Missing walking speed base");
  function items(steps: readonly Contribution[], equipped: boolean) {
    return steps.map(({ value, source }) => {
      if (!source.itemId) throw new RangeError("Missing movement source");
      return {
        itemId: source.itemId,
        boots:
          bootsDefinitionId !== undefined &&
          source.definitionId === bootsDefinitionId,
        active: equipped,
        feet: value,
      };
    });
  }
  return {
    baseFeet: base.value,
    flyingFeet,
    sources: [...items(active, true), ...items(inactive, false)],
  };
}
