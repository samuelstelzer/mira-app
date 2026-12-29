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
import {
  AsyncCharacterSheet,
  characterSourceKey,
  createSheetI18n,
} from "@/features/character-sheet/ui";
import { AsyncSignIn, sessionSourceKey } from "@/features/auth/ui";
import {
  createSessionAdapter,
  entryWarning,
  recordActivity,
} from "./sessionAdapter";
import type { CharacterDraftViewModel } from "@/features/character-sheet";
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
  const draft = shallowRef<CharacterDraftViewModel>();
  const storageError = shallowRef(false);
  const warning = entryWarning();
  function discard() {
    draft.value = undefined;
    storageError.value = false;
    try {
      warning.clear();
    } catch {
      // An unreadable marker still triggers the conservative sign-out warning.
    }
  }
  const match = location.hash.match(/^#character=(.*)$/);
  if (match) history.replaceState(null, "", "/");
  const access = personalAccess(
    match
      ? /^[a-f0-9]{64}$/.test(match[1] ?? "")
        ? match[1]
        : "invalid"
      : undefined,
    undefined,
    discard,
  );
  const Account = {
    props: {
      covered: Boolean,
      session: { type: String, required: true as const },
      recheck: { type: Function, required: true as const },
    },
    setup(props: { covered: boolean; session: string; recheck: () => void }) {
      provide(
        characterSourceKey,
        personalCharacter(access.bind(props.session)),
      );
      watch(
        () => props.covered,
        (hidden) => {
          if (hidden) access.loaded.value = false;
        },
      );
      function navigation(e: Event) {
        if (
          props.covered ||
          !e.isTrusted ||
          (!access.loaded.value && access.state.value !== "empty")
        )
          return;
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
              ".masthead button, main:not(.request-state) button",
            )
          )
        )
          return;
        if (
          e.type === "touchend" &&
          !(
            e.target instanceof Element &&
            e.target.closest("main") &&
            !e.target.closest("button,input,label")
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
      function edit(next: CharacterDraftViewModel) {
        if (props.covered || access.state.value !== "empty") return;
        try {
          warning.update(props.session, Object.values(next).some(Boolean));
          storageError.value = false;
          draft.value = next;
        } catch {
          storageError.value = true;
        }
      }
      return () => [
        !props.covered &&
        access.interrupted.value &&
        (access.loaded.value || access.state.value === "empty")
          ? h(ConnectionNotice)
          : null,
        access.state.value
          ? h(AccountEntry, {
              state: access.state.value,
              draft: access.state.value === "empty" ? draft.value : undefined,
              storageError: storageError.value,
              onEdit: edit,
              onDiscard: discard,
              onBack: access.state.value === "expired" ? props.recheck : reset,
            })
          : h(AsyncCharacterSheet, { covered: props.covered }),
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
