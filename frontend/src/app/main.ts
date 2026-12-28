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

let app: ReturnType<typeof createApp> | undefined;
function stop() {
  app?.unmount();
  app = undefined;
}
function reset() {
  if (!app) return;
  stop();
  history.replaceState(null, "", "/");
  start();
}
function start() {
  app = createApp(() =>
    h(PlayFrame, null, () => h(AsyncSignIn, { onSignedOut: reset })),
  )
    .use(i18n)
    .use(createPinia())
    .use(PiniaColada)
    .provide(sessionSourceKey, sessionAdapter);
  app.mount("#app");
}
addEventListener("pagehide", () => {
  // A page in the back-forward cache cannot observe a peer finishing sign-out.
  history.replaceState(null, "", "/");
  stop();
});
addEventListener("pageshow", () => {
  if (!app) start();
});
start();
