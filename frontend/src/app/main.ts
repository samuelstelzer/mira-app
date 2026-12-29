import { PiniaColada } from "@pinia/colada";
import { createPinia } from "pinia";
import {
  createApp,
  h,
  watch,
  watchEffect,
  shallowRef,
  provide,
  onUnmounted,
} from "vue";
import PlayFrame from "./PlayFrame.vue";
import AccountEntry from "./AccountEntry.vue";
import { personalCharacter } from "./characterAdapter";
import { personalAccess } from "./personalAccess";
import { sheetDestination } from "./sheetDestination";
import {
  AsyncCharacterSheet,
  characterSourceKey,
  createSheetI18n,
} from "@/features/character-sheet/ui";
import { AsyncSignIn, sessionSourceKey } from "@/features/auth/ui";
import { createSessionAdapter, recordActivity } from "./sessionAdapter";
import ConnectionNotice from "./ConnectionNotice.vue";
import "./theme.scss";

const i18n = createSheetI18n(navigator.language);
const viewing = shallowRef(false);
watchEffect(() => {
  document.documentElement.lang = i18n.global.locale.value;
  document.title = viewing.value
    ? i18n.global.t("title")
    : i18n.global.locale.value === "de"
      ? "Mira · Anmeldung"
      : "Mira · Sign in";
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
  const destination = sheetDestination(location.hash);
  if (destination) history.replaceState(null, "", "/");
  const access = personalAccess(
    destination?.target,
    undefined,
    destination?.detail,
  );
  const Account = {
    props: {
      covered: Boolean,
      session: { type: String, required: true as const },
      recheck: { type: Function, required: true as const },
    },
    setup(props: { covered: boolean; session: string; recheck: () => void }) {
      const binding = access.bind(props.session);
      provide(characterSourceKey, personalCharacter(binding));
      watch(
        () => props.covered,
        (hidden) => {
          if (hidden) access.loaded.value = false;
        },
      );
      function navigation(e: Event) {
        if (props.covered || !e.isTrusted || !access.loaded.value) return;
        if (
          e.type === "input" &&
          !(e.target instanceof HTMLInputElement && e.target.closest("main"))
        )
          return;
        if (e instanceof KeyboardEvent) {
          if (
            e.repeat ||
            e.defaultPrevented ||
            e.metaKey ||
            e.ctrlKey ||
            e.altKey
          )
            return;
          if (e.key === " ") {
            if (e.target !== document.body) return;
          } else if (
            ![
              "Tab",
              "ArrowUp",
              "ArrowDown",
              "PageUp",
              "PageDown",
              "Home",
              "End",
            ].includes(e.key)
          )
            return;
        }
        if (
          e.type === "click" &&
          !(
            e.target instanceof Element &&
            e.target.closest(
              ".masthead button, main:not(.request-state) button, main a",
            )
          )
        )
          return;
        if (
          e.type === "touchend" &&
          !(
            e.target instanceof Element &&
            e.target.closest("main") &&
            !e.target.closest("button,input,label,a")
          )
        )
          return;
        void access.interact(recordActivity);
      }
      const events = ["click", "input", "keydown", "touchend", "wheel"];
      for (const event of events)
        document.addEventListener(event, navigation, {
          passive: true,
          capture: event === "click" || event === "input",
        });
      viewing.value = true;
      onUnmounted(() => {
        for (const event of events)
          document.removeEventListener(
            event,
            navigation,
            event === "click" || event === "input",
          );
        viewing.value = false;
      });
      return () =>
        access.state.value
          ? h(AccountEntry, {
              state: access.state.value,
              onBack: access.state.value === "expired" ? props.recheck : reset,
            })
          : [
              !props.covered && access.interrupted.value && access.loaded.value
                ? h(ConnectionNotice)
                : null,
              h(AsyncCharacterSheet, {
                covered: props.covered,
                initialDetail: binding.detail,
                onNavigate: binding.rememberDetail,
                onTraverse: navigation,
              }),
            ];
    },
  };
  app = createApp({
    setup() {
      onUnmounted(access.dispose);
      return () =>
        h(PlayFrame, null, () =>
          h(
            AsyncSignIn,
            {
              onSignedOut: reset,
              registration: startView.value,
              onRemember: remember,
              onDismiss: dismiss,
            },
            {
              account: ({
                covered,
                session,
                recheck,
              }: {
                covered: boolean;
                session: string;
                recheck: () => void;
              }) =>
                covered && access.state.value
                  ? null
                  : h(Account, {
                      key: session + access.revision.value,
                      covered,
                      session,
                      recheck,
                    }),
            },
          ),
        );
    },
  })
    .use(i18n)
    .use(createPinia())
    .use(PiniaColada)
    .provide(sessionSourceKey, createSessionAdapter(access.checked));
  app.mount("#app");
}
addEventListener("hashchange", () => {
  if (location.hash.startsWith("#character=")) {
    stop();
    startView.value = undefined;
    start();
    return;
  }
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
