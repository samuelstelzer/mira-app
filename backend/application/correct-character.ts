export type CharacterChange = {
  kind: "scores";
  baseAbilities: Partial<
    Record<
      | "strength"
      | "dexterity"
      | "constitution"
      | "intelligence"
      | "wisdom"
      | "charisma",
      number
    >
  >;
};
export type CorrectionOutcome = "saved" | "invalid" | "conflict";
export type CharacterCorrection = (request: {
  browser: string;
  token: string;
  session: string;
  target: string;
  input: { operation: string; basis: string; change: CharacterChange };
}) => Promise<CorrectionOutcome | "unauthorized" | "denied">;

export function correctDocument(
  document: { name: string; baseAbilities: Record<string, number | undefined> },
  change: CharacterChange,
) {
  const { name, ...rest } = document;
  if (!name.trim()) throw Error("Missing character name");
  return { ...rest, baseAbilities: change.baseAbilities };
}
