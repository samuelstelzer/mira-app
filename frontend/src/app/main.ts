import { PiniaColada } from "@pinia/colada";
import { createPinia } from "pinia";
import { createApp, h, watchEffect } from "vue";
import PlayFrame from "./PlayFrame.vue";
import { createSheetI18n } from "@/features/character-sheet/ui";
import { AsyncSignIn, sessionSourceKey } from "@/features/auth/ui";
import { sessionAdapter } from "./sessionAdapter";
import "./theme.scss";

const i18n = createSheetI18n(navigator.language);
watchEffect(() => {
  document.documentElement.lang = i18n.global.locale.value;
  document.title =
    i18n.global.locale.value === "de" ? "Mira · Anmeldung" : "Mira · Sign in";
});

createApp(() => h(PlayFrame, null, () => h(AsyncSignIn)))
  .use(i18n)
  .use(createPinia())
  .use(PiniaColada)
  .provide(sessionSourceKey, sessionAdapter)
  .mount("#app");
