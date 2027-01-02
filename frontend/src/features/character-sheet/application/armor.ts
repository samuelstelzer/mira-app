import type { ArmorDraft } from "@/features/character-sheet/correctionViewModel";
import type { CharacterData } from "@/features/character-sheet/ports/characterSource";
type Adjustment = CharacterData["input"]["armorAdjustment"];
export function armorDraft(value: Adjustment): ArmorDraft {
  return {
    kind: value?.kind ?? "calculated",
    value: value ? String(value.value) : "",
    source: value?.source ?? "",
  };
}
export function armorIssue(draft?: ArmorDraft) {
  if (!draft || draft.kind === "calculated") return;
  if (
    !/^[+-]?\d+$/.test(draft.value.trim()) ||
    !Number.isSafeInteger(Number(draft.value))
  )
    return "value" as const;
  const source = draft.source.trim();
  if (
    [...source].length > 120 ||
    source.includes("\u0000") ||
    /\p{Surrogate}/u.test(source) ||
    /[\r\n\u2028\u2029]/.test(source)
  )
    return "source" as const;
}
export function parseArmor(draft: ArmorDraft): Adjustment | null {
  if (draft.kind === "calculated") return null;
  if (armorIssue(draft)) return;
  const source = draft.source.trim();
  return {
    kind: draft.kind,
    value: Number(draft.value),
    ...(source ? { source } : {}),
  };
}
export function reviewedArmor(
  original: ArmorDraft | undefined,
  draft: ArmorDraft | undefined,
  current: ArmorDraft | undefined,
) {
  if (
    !draft ||
    !current ||
    !original ||
    draft.kind !== original.kind ||
    current.kind !== original.kind
  )
    return draft;
  return {
    kind: draft.kind,
    value: draft.value === original.value ? current.value : draft.value,
    source: draft.source === original.source ? current.source : draft.source,
  };
}
export function savedArmor(raw: unknown): ArmorDraft {
  if (
    !raw ||
    typeof raw !== "object" ||
    !("kind" in raw) ||
    (raw.kind !== "total" &&
      raw.kind !== "modifier" &&
      raw.kind !== "calculated") ||
    !("value" in raw) ||
    typeof raw.value !== "string" ||
    !("source" in raw) ||
    typeof raw.source !== "string"
  )
    throw Error("Invalid armor draft");
  return { kind: raw.kind, value: raw.value, source: raw.source };
}
