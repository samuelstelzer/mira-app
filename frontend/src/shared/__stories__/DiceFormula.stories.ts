import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { h } from "vue";
import DiceFormula from "@/shared/DiceFormula.vue";
const meta = {
  title: "Design/Würfelformeln",
  id: "design-dice",
} satisfies Meta;
export default meta;
const shapes = [4, 6, 8, 10, 12, 20, 100] as const;
export const Konturen: StoryObj = {
  render: () => ({
    setup() {
      return () =>
        h(
          "main",
          {
            style: {
              margin: "1rem auto",
              maxWidth: "26rem",
              padding: "1rem",
              background: "var(--panel-background)",
              border: "var(--panel-border)",
              borderRadius: "var(--radius-panel)",
            },
          },
          shapes.map((faces) =>
            h(
              "div",
              {
                style: {
                  paddingBlock: ".55rem",
                  display: "flex",
                  flexWrap: "wrap",
                  justifyContent: "space-around",
                  gap: ".5rem",
                },
              },
              (["de", "en"] as const).map((language) =>
                h(DiceFormula, {
                  faces,
                  language,
                  lang: language,
                  count: faces === 10 ? 6 : 1,
                  modifier: faces === 10 ? 12 : faces === 6 ? -1 : 0,
                }),
              ),
            ),
          ),
        );
    },
  }),
};
