export type SheetPageViewModel =
  | "overview"
  | "spells"
  | { spellId: string; classId: string; grantKey: string };
