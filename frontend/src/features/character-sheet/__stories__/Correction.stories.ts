import type { Meta, StoryObj } from "@storybook/vue3-vite";
import CharacterCorrection from "@/features/character-sheet/CharacterCorrection.vue";
import { mira } from "./mira";
import {
  scoreDraft,
  previewScores,
} from "@/features/character-sheet/application/correction";
const meta = {
  title: "Spielansicht/Korrektur",
  component: CharacterCorrection,
} satisfies Meta<typeof CharacterCorrection>;
export default meta;
const current = scoreDraft(mira);
const fields = { ...current, dexterity: "11" };
const armor = { kind: "modifier" as const, value: "+2", source: "" };
export const Scores: StoryObj<typeof meta> = {
  args: {
    current,
    locked: false,
    complete: true,
    canSubmit: true,
    stale: false,
    currentArmor: { kind: "calculated", value: "", source: "" },
    draft: {
      basis: "a".repeat(64),
      kind: "scores",
      fields,
      original: current,
      armor,
    },
    preview: previewScores(mira, fields, undefined, armor),
  },
};

import { guidance } from "@/features/character-sheet/application/correction";
const options = [
  {
    id: "core:species:half-elf:2014",
    type: "species",
    edition: "2014",
    speedFeet: 30,
    darkvision: true,
  },
  {
    id: "core:species:swiftling:2024",
    type: "species",
    edition: "2024",
    speedFeet: 25,
    darkvision: false,
  },
  { id: "core:background:guide:2024", type: "background", edition: "2024" },
  { id: "origin:background:scout:2014", type: "background", edition: "2014" },
  { id: "origin:feat:watchful:2024", type: "feat", edition: "2024" },
] as const;
const origin = {
  creationRules: "2024" as const,
  speciesId: "core:species:half-elf:2014",
  backgroundId: "origin:background:scout:2014",
  increases: { dexterity: 2, wisdom: 1 },
};
export const Origin: StoryObj<typeof meta> = {
  args: {
    current,
    locked: false,
    complete: true,
    canSubmit: true,
    stale: false,
    options,
    advice: guidance({ ...mira, originOptions: options }, origin),
    draft: {
      basis: "a".repeat(64),
      kind: "origin",
      origin,
      fields: current,
      original: current,
    },
    preview: previewScores(mira, current, origin),
  },
};

import { trainingView } from "@/features/character-sheet/application/training";
const entry = {
  category: "skill" as const,
  target: "stealth",
  rank: "trained" as const,
};
const sheet = {
  ...mira,
  training: {
    entries: [
      { ...entry, id: "skill", acquired: false },
      {
        ...entry,
        id: "save",
        category: "save" as const,
        target: "dexterity",
        acquired: false,
      },
    ],
    grants: [
      {
        ...entry,
        category: "language" as const,
        target: "Elfisch",
        source: "Archiv",
      },
    ],
  },
};
const training = {
  action: "correct" as const,
  id: "skill",
  value: { ...entry, rank: "expertise" as const },
};
export const Training: StoryObj<typeof meta> = {
  args: {
    current,
    locked: false,
    complete: true,
    canSubmit: true,
    stale: false,
    training: trainingView(sheet),
    proposedTraining: trainingView(sheet, training),
    draft: {
      kind: "training",
      training,
      basis: "a".repeat(64),
      fields: current,
      original: current,
    },
  },
};

export const Conflict: StoryObj<typeof meta> = {
  args: {
    ...Scores.args,
    current: { ...current, dexterity: "15" },
    training: trainingView(sheet),
    stale: true,
    canSubmit: false,
    preview: undefined,
  },
};

import { levelView } from "@/features/character-sheet/application/levels";

const rows = Array.from({ length: 12 }, (_, i) => ({
  id: String(i),
  classId: i < 8 ? "paths:class:paladin:2024" : "paths:class:warlock:2024",
  roll: "",
  adjustment: "",
}));
export const Levels: StoryObj<typeof meta> = {
  args: {
    ...Scores.args,
    levels: levelView(rows),
    draft: {
      kind: "levels",
      levels: rows,
      basis: "a".repeat(64),
      fields: current,
      original: current,
    },
  },
};

import { ranger, rogue } from "./ranger";
export const Gain: StoryObj<typeof meta> = {
  args: {
    ...Scores.args,
    levels: levelView(undefined, ranger, rogue),
    draft: {
      kind: "gain",
      gain: rogue,
      basis: "a".repeat(64),
      fields: current,
      original: current,
    },
  },
};

const changes = levelView(undefined, ranger).saved.map((row, i) => {
  if (i === 1) return { ...row, fixed: true };
  if (i === 2)
    return {
      ...row,
      specialization: {
        levelId: row.id,
        classTechnique: "trail",
        subclass: "mirror",
      },
    };
  if (i === 3) return { ...row, increases: { constitution: 1, wisdom: 1 } };
  return row;
});
export const Advancement: StoryObj<typeof meta> = {
  args: {
    ...Scores.args,
    levels: levelView(changes, ranger),
    draft: {
      kind: "levels",
      levels: changes,
      basis: "a".repeat(64),
      fields: current,
      original: current,
    },
  },
};
