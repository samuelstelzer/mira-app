import { mira } from "./mira";
import type { CharacterData } from "@/features/character-sheet/ports/characterSource";

const source = {
  classId: "ranger",
  className: { de: "Pfadfinderin", en: "Pathfinder" },
};
export const nera: CharacterData = {
  ...mira,
  name: "Nera",
  spells: [
    {
      ...source,
      grantKey: "hiddenPath",
      spellId: "pathway",
      name: { de: "Sternenpfad", en: "Star Path" },
      edition: "2024",
      rank: 2,
      prepared: false,
    },
    {
      ...source,
      grantKey: "guidingLight",
      spellId: "light",
      name: { de: "Sternenlicht", en: "Starlight" },
      edition: "2014",
      rank: 1,
      prepared: true,
    },
  ],
};
