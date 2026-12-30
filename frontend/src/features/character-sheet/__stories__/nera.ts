import { mira } from "./mira";
import type { CharacterData } from "@/features/character-sheet/ports/characterSource";

const publication = {
  year: 2017,
  translations: {
    de: { name: "Wege durch die Nacht", abbreviation: "WdN", revision: "2" },
    en: { name: "Trails at Night", abbreviation: "TaN", revision: "1" },
  },
};
const source = {
  classId: "ranger",
  sourceName: { de: "Pfadfinderin", en: "Pathfinder" },
};
export const nera: CharacterData = {
  ...mira,
  name: "Nera",
  spells: [
    {
      ...source,
      grantKey: "hiddenPath",
      school: {
        de: "Bannmagie",
        en: "Abjuration",
      },
      properties: {
        castingTime: {
          de: "1 Minute",
          en: "1 minute",
        },
        range: {
          de: "Berührung",
          en: "Touch",
        },
        area: {
          de: "Linie von 6 m",
          en: "20 ft line",
        },
        duration: {
          de: "Bis zu 10 Minuten",
          en: "Up to 10 minutes",
        },
        concentration: true,
        ritual: true,
        restrictions: "none",
        description: {
          de: "Ein schmaler Pfad glimmt zwischen zwei Wegsteinen auf. Wer den Pfad zum ersten Mal betritt, kann die Wärme aufnehmen und Trefferpunkte zurückerhalten. Ein versetzter Wegstein beendet das Leuchten.",
          en: "A narrow path glows between two waystones. Anyone stepping onto it for the first time can draw on its warmth to regain hit points. Moving either stone ends the glow.",
        },
        conditions: {
          de: "Beim ersten Betreten",
          en: "On first entry",
        },
        attackType: "none",
        damageTypes: "none",
        healing: {
          de: "Trefferpunkte zurückgewinnen",
          en: "Regain hit points",
        },
        formula: {
          de: "2W8 + 3",
          en: "2d8 + 3",
        },
        scaling: {
          de: "1W8 zusätzlich je Rang über 2",
          en: "Add 1d8 per rank above 2",
        },
      },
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
      properties: {
        castingTime: {
          de: "1 Aktion",
          en: "1 action",
        },
        range: {
          de: "18 m",
          en: "60 ft",
        },
        area: {
          de: "Ein Ziel",
          en: "One target",
        },
        duration: {
          de: "1 Runde",
          en: "1 round",
        },
        concentration: false,
        ritual: "unknown",
        restrictions: {
          de: "Nur unter freiem Himmel",
          en: "Outdoors only",
        },
        description: {
          de: "Ein Lichtfaden spannt sich zwischen deiner Hand und einem sichtbaren Ziel. Triffst du es, blitzt der Faden auf und hinterlässt einen schimmernden Ring. Der Ring wirft kein Licht und verrät den Standort des Ziels nur dir.\n\nSpiegelt sich das Ziel in einem stillen See, erscheint der Ring ausnahmsweise nur auf dem Wasser. Die Spiegelung ist kein zweites Ziel.",
          en: "A thread of light stretches from your hand to a target you can see. On a hit, the thread flashes and leaves a shimmering ring. The ring sheds no light and reveals the target’s position only to you.\n\nIf a still lake reflects the target, the ring appears on the water alone. The reflection is never a second target.",
        },
        conditions: {
          de: "Bei einem Treffer",
          en: "On a hit",
        },
        attackType: {
          de: "Zauberfernangriff",
          en: "Ranged spell attack",
        },
        damageTypes: {
          de: "Licht und Kälte",
          en: "Light and cold",
        },
        healing: "none",
        formula: {
          de: "2W6 + 1W6 × (eingesetzter Zauberrang − 1) + Zauberattributsmodifikator",
          en: "2d6 + 1d6 × (spell rank used − 1) + spellcasting ability modifier",
        },
        scaling: {
          de: "Je Rang über 1 kommt 1W6 hinzu.",
          en: "Add 1d6 for each rank above 1.",
        },
        table: {
          caption: {
            de: "Schadenswürfel vor Modifikatoren",
            en: "Damage dice before modifiers",
          },
          labelHeading: {
            de: "Rang",
            en: "Rank",
          },
          valueHeading: {
            de: "Schaden",
            en: "Damage",
          },
          rows: [
            {
              label: {
                de: "1",
                en: "1",
              },
              value: {
                de: "2W6",
                en: "2d6",
              },
            },
            {
              label: {
                de: "2",
                en: "2",
              },
              value: {
                de: "3W6",
                en: "3d6",
              },
            },
            {
              label: {
                de: "3",
                en: "3",
              },
              value: {
                de: "4W6",
                en: "4d6",
              },
            },
          ],
        },
      },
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
          material: {
            kind: "original",
            wordingEn: "The sand fades as the light goes out.",
            publishedTranslationDe:
              "Der Sand bleibt zurück, wenn das Licht erlischt.",
          },
          locations: {
            de: { page: 17, section: "Himmelslichter" },
            en: { page: 23, section: "Celestial Lights" },
          },
        },
        {
          publication: {
            year: 2021,
            translations: {
              en: {
                name: "Night Notes",
                abbreviation: "NN",
                revision: "3",
              },
            },
          },
          material: {
            kind: "correction",
            wordingEn: "Casting consumes the star sand, even on a miss.",
            clarificationEn:
              "The ring marks a hit. It does not determine when you spend the sand.",
            editorialTranslationDe:
              "Beim Wirken wird der Sternensand verbraucht, auch wenn der Angriff verfehlt.",
            summary: {
              de: "Der Verbrauch hängt nicht vom Treffer ab.",
              en: "Consumption does not depend on a hit.",
            },
            conclusion: {
              de: "Auch für einen zweiten Versuch brauchst du neuen Sternensand.",
              en: "A second attempt also needs fresh star sand.",
            },
          },
          locations: {
            en: {
              section: "Star sand",
              url: "retired:night-notes",
            },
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
      properties: {
        castingTime: "unknown",
        range: "unknown",
        area: "unknown",
        duration: {
          de: "1 Minute",
          en: "1 minute",
        },
        concentration: "disputed",
        ritual: false,
        restrictions: "restricted",
        description: "unknown",
        conditions: "unknown",
        attackType: "unknown",
        damageTypes: "unknown",
        healing: "unknown",
        formula: "unknown",
        scaling: "unknown",
      },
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
