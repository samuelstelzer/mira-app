import { setup, type Preview } from "@storybook/vue3-vite";
import { createSheetI18n } from "../src/features/character-sheet/ui";
import PlayFrame from "../src/app/PlayFrame.vue";
import "../src/app/theme.scss";

setup((app, context) => {
  const i18n = createSheetI18n("de");
  if (context?.parameters.longLabels) {
    i18n.global.mergeLocaleMessage("de", {
      retry: "Den zuletzt gespeicherten Spielstand erneut laden",
      lastSave: "Zeitpunkt der letzten bestätigten Speicherung",
    });
  }
  app.use(i18n);
});

export default {
  parameters: { layout: "fullscreen" },
  decorators: [
    (_, context) => ({
      components: { PlayFrame },
      setup: () => ({ theme: context.parameters.theme }),
      template: '<PlayFrame :initial-theme="theme"><story /></PlayFrame>',
    }),
  ],
} satisfies Preview;
