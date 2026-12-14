import { setup, type Preview } from "@storybook/vue3-vite";
import { createSheetI18n } from "../src/features/character-sheet";
import PlayFrame from "../src/app/PlayFrame.vue";
import "../src/app/style.css";

setup((app, context) => {
  const i18n = createSheetI18n("de");
  if (context?.parameters.longLabels) {
    i18n.global.mergeLocaleMessage("de", {
      retry: "Den zuletzt gespeicherten Spielstand erneut laden",
    });
  }
  app.use(i18n);
});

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
