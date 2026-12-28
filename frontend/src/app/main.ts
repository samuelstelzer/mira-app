import { PiniaColada } from "@pinia/colada";
import { createPinia } from "pinia";
import { createApp, h, watchEffect, shallowRef } from "vue";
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

declare function takeRegistrationToken(): string | undefined;
function initialRegistration() {
  const token = takeRegistrationToken();
  return token !== undefined
    ? { token }
    : typeof history.state?.registration === "string"
      ? { reference: String(history.state.registration) }
      : undefined;
}
const startView = shallowRef(initialRegistration());
function remember(reference: string) {
  history.replaceState({ registration: reference }, "", "/");
}
function dismiss() {
  history.replaceState(null, "", "/");
  startView.value = undefined;
}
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
    h(PlayFrame, null, () =>
      h(AsyncSignIn, {
        onSignedOut: reset,
        registration: startView.value,
        onRemember: remember,
        onDismiss: dismiss,
      }),
    ),
  )
    .use(i18n)
    .use(createPinia())
    .use(PiniaColada)
    .provide(sessionSourceKey, sessionAdapter);
  app.mount("#app");
}
addEventListener("hashchange", () => {
  if (!location.hash.startsWith("#register=")) return;
  const token = location.hash.slice("#register=".length);
  history.replaceState(null, "", "/");
  startView.value = { token };
  reset();
});
addEventListener("pagehide", () => {
  // A page in the back-forward cache cannot observe a peer finishing sign-out.
  if (!startView.value) history.replaceState(null, "", "/");
  stop();
  startView.value = undefined;
});
addEventListener("pageshow", () => {
  if (!app) start();
});
start();
