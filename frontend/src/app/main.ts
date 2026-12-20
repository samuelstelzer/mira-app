import { PiniaColada } from "@pinia/colada";
import { createPinia } from "pinia";
import { createApp, h, watchEffect } from "vue";
import PlayFrame from "./PlayFrame.vue";
import {
  AsyncCharacterSheet,
  characterSourceKey,
  createSheetI18n,
} from "@/features/character-sheet/ui";
import { characterAdapter } from "./characterAdapter";
import "./theme.scss";

const i18n = createSheetI18n(navigator.language);
watchEffect(() => {
  document.documentElement.lang = i18n.global.locale.value;
  document.title = i18n.global.t("title");
});

createApp(() => h(PlayFrame, null, () => h(AsyncCharacterSheet)))
  .use(i18n)
  .use(createPinia())
  .use(PiniaColada)
  .provide(characterSourceKey, characterAdapter)
  .mount("#app");
