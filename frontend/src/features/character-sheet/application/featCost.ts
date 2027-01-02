import type {
  CounterPool,
  ResourceChoice,
} from "@/features/character-sheet/resourceChoiceViewModel";

// The synthetic grant is identified by its source and local keys, never by its translated label.
const grant = "example:feat:star-step:2024";
const key = "freeUse";
const linkKey = "step";

export function starStep(pools: CounterPool[] | undefined) {
  return pools?.find(
    (p) =>
      p.sourceId === grant &&
      p.key === key &&
      p.unit === "uses" &&
      p.maximum === 1 &&
      (p.minimum ?? 0) === 0 &&
      p.recovery === "long" &&
      p.links.length === 1 &&
      p.links[0]?.key === linkKey &&
      p.links[0].cost === 1 &&
      !p.links[0].itemId,
  );
}
export function featOption(option: "allowance" | "slot") {
  return option === "allowance"
    ? { feat: grant, counter: { sourceId: grant, key, linkKey, input: "1" } }
    : { feat: grant, rank: 1 };
}
export function validPayment(
  choice: ResourceChoice & { feat?: string },
  pools: CounterPool[] | undefined,
) {
  if (choice.feat === undefined)
    return !(
      choice.counter?.sourceId === grant &&
      choice.counter.key === key &&
      starStep(pools)
    );
  if (choice.feat !== grant || !starStep(pools)) return false;
  const counter = choice.counter;
  return counter
    ? counter.sourceId === grant &&
        counter.key === key &&
        counter.linkKey === linkKey &&
        counter.input === "1"
    : choice.rank === 1 && choice.pactSourceId === undefined;
}
