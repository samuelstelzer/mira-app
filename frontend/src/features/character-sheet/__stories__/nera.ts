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
      components: {
        verbal: "notRequired",
        somatic: "required",
        material: {
          status: "required",
          name: { de: "Kristall", en: "Crystal" },
          minimumValue: { goldPieces: 5 },
          consumption: "retained",
        },
      },
      sources: [
        {
          publication,
          locations: {
            de: { page: 19, section: "Pfade" },
            en: { page: 25, section: "Paths" },
          },
        },
      ],
      prepared: false,
    },
    {
      ...source,
      grantKey: "guidingLight",
      spellId: "light",
      name: { de: "Sternenlicht", en: "Starlight" },
      edition: "2014",
      rank: 1,
      components: {
        verbal: "required",
        somatic: "notRequired",
        material: {
          status: "required",
          name: { de: "Sternensand", en: "Star sand" },
          minimumValue: { status: "unknown" },
          consumption: "consumed",
        },
        displayWording: {
          de: "Sprich den Namen eines Sterns. Der Sternensand verglüht dabei.",
          en: "Speak the name of a star. The star sand burns away.",
        },
      },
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
    {
      ...source,
      grantKey: "sparks",
      spellId: "sparks",
      name: { de: "Funkenflug", en: "Sparks" },
      edition: "2024",
      rank: 2,
      prepared: false,
      components: {
        verbal: "required",
        somatic: "required",
        material: {
          status: "required",
          name: { de: "Feuerstein", en: "Flint" },
          minimumValue: { status: "disputed" },
          consumption: "unknown",
        },
      },
      sources: [
        {
          publication,
          locations: {
            de: { page: 20, section: "Funken" },
            en: { page: 26, section: "Sparks" },
          },
        },
      ],
    },
    {
      ...source,
      grantKey: "nightWatch",
      spellId: "watch",
      name: { de: "Nachtwache", en: "Night Watch" },
      edition: "2024",
      rank: 2,
      prepared: false,
      components: {
        verbal: "required",
        somatic: "required",
        material: {
          status: "required",
          name: { de: "Feder", en: "Feather" },
          minimumValue: { status: "restricted" },
          consumption: "restricted",
        },
      },
      sources: [
        {
          publication,
          locations: {
            de: { page: 21, section: "Wachen" },
            en: { page: 27, section: "Watches" },
          },
        },
      ],
    },
    {
      ...source,
      grantKey: "moonTrace",
      spellId: "moon",
      name: { de: "Mondspur", en: "Moon Trace" },
      edition: "2024",
      rank: 2,
      prepared: false,
      components: {
        verbal: "required",
        somatic: "required",
        material: {
          status: "required",
          name: { de: "Kreide", en: "Chalk" },
          minimumValue: { status: "notRequired" },
          consumption: "consumed",
        },
      },
      sources: [
        {
          publication,
          locations: {
            de: { page: 22, section: "Spuren" },
            en: { page: 28, section: "Traces" },
          },
        },
      ],
    },
  ],
};
