import type { Preview } from "@storybook/vue3-vite";
import PlayFrame from "../src/app/PlayFrame.vue";
import "../src/app/style.css";

export default {
  parameters: { layout: "fullscreen" },
  decorators: [
    (_, context) => ({
      components: { PlayFrame },
      setup: () => ({ light: context.parameters.light === true }),
      template: '<PlayFrame :initial-light="light"><story /></PlayFrame>',
    }),
  ],
} satisfies Preview;
