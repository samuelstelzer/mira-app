import { history, levelView } from "./levels";
import type { CharacterDraftViewModel } from "@/features/character-sheet/characterDraftViewModel";
import type { abilityNames } from "@/features/character-sheet/overview/characterSheetViewModel";

export function firstSave(draft: CharacterDraftViewModel) {
  const name = draft.name?.trim();
  if (
    !name ||
    !draft.rules ||
    (draft.levels?.length && !levelView(draft.levels).preview)
  )
    return;
  const baseAbilities: Partial<Record<(typeof abilityNames)[number], number>> =
    {};
  for (const key of Object.keys(draft)) {
    if (key === "name" || key === "rules" || key === "levels") continue;
    const ability = key as (typeof abilityNames)[number];
    const value = draft[ability]?.trim();
    if (!value) continue;
    if (
      !/^\d+$/.test(value) ||
      !Number.isSafeInteger(Number(value)) ||
      Number(value) < 1
    )
      return;
    baseAbilities[ability] = Number(value);
  }
  return {
    name,
    ...(draft.levels?.length ? { levels: history(draft.levels) } : {}),
    baseAbilities,
    ruleSet: "core:rule-set:standard:2024",
    version: "C",
  };
}
