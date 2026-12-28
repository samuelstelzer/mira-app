import { mira } from "./mira";
import type { CharacterData } from "@/features/character-sheet/ports/characterSource";

const publication = {
  year: 2017,
  translations: {
    de: { name: "Wege durch die Nacht", abbreviation: "WdN" },
    en: { name: "Trails at Night", abbreviation: "TaN" },
  },
};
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
      sources: [],
      prepared: false,
    },
    {
      ...source,
      grantKey: "guidingLight",
      spellId: "light",
      name: { de: "Sternenlicht", en: "Starlight" },
      edition: "2014",
      rank: 1,
      school: { de: "Hervorrufung", en: "Evocation" },
      sources: [
        {
          publication,
          locations: {
            de: { page: 17, section: "Himmelslichter" },
            en: { page: 23, section: "Celestial Lights" },
          },
        },
      ],
      prepared: true,
    },
    {
      ...source,
      grantKey: "mistCall",
      spellId: "mist",
      name: { de: "Nebelruf", en: "Mist Call" },
      edition: "2014",
      prepared: false,
      sources: [
        {
          publication,
          locations: {
            de: { page: 34, section: "Am See" },
            en: { page: 48, section: "By the Lake" },
          },
        },
      ],
    },
  ],
};
