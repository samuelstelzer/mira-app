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
