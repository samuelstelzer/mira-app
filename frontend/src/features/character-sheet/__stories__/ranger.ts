import type { CharacterData } from "@/features/character-sheet/ports/characterSource";
import { mira } from "./mira";
const classId = "core:class:ranger:2024";
const classOptions = [
  { id: classId, hitDie: 10 },
  { id: "paths:class:rogue:2024", hitDie: 8 },
];
export const ranger: CharacterData = {
  ...mira,
  classOptions,
  input: {
    ...mira.input,
    classes: classOptions,
    levels: [
      { id: "start", classId },
      ...[6, 5, 7].map((hitPointRoll, i) => ({
        id: String(i),
        classId,
        hitPointRoll,
        hitPointRollAdjustment: 0,
      })),
    ],
  },
};
export const rogue = {
  id: "new",
  classId: "paths:class:rogue:2024",
  roll: "4",
  adjustment: "",
};
