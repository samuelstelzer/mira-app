import { history, levelView } from "./levels";
import type { CharacterDraftViewModel } from "@/features/character-sheet/characterDraftViewModel";
import { parsedScores } from "./correction";

export function firstSave(draft: CharacterDraftViewModel) {
  const name = draft.name?.trim();
  if (
    !name ||
    [name, draft.language ?? ""].some(
      (s) => s.includes("\u0000") || /\p{Surrogate}/u.test(s),
    ) ||
    !draft.rules ||
    (draft.levels?.length && !levelView(draft.levels).preview)
  )
    return;
  const baseAbilities = parsedScores(draft, true);
  if (!baseAbilities) return;
  const maximum = draft.recordedMaximum?.trim();
  const language = draft.language?.trim();
  if (
    maximum &&
    (!/^\d+$/.test(maximum) ||
      !Number.isSafeInteger(Number(maximum)) ||
      Number(maximum) < 1)
  )
    return;
  if (
    language &&
    (language.length > 120 || /[\r\n\u2028\u2029]/.test(language))
  )
    return;
  return {
    name,
    ...(maximum ? { recordedMaximum: Number(maximum) } : {}),
    ...(language ? { language } : {}),
    ...(draft.levels?.length ? { levels: history(draft.levels) } : {}),
    baseAbilities,
    ruleSet: "core:rule-set:standard:2024",
    version: "C",
  };
}
