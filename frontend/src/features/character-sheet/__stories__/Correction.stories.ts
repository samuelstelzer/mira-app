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
export const Scores: StoryObj<typeof meta> = {
  args: {
    current,
    locked: false,
    complete: true,
    canSubmit: true,
    stale: false,
    draft: { basis: "a".repeat(64), kind: "scores", fields, original: current },
    preview: previewScores(mira, fields),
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
