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
import ProfileNavigation from "./ProfileNavigation.vue";
import { hasProfileWork } from "./sessionAdapter";
import { createProfileAdapter } from "./profileAdapter";
import { AsyncAccountProfile, profileSourceKey } from "@/features/auth/ui";
import { personalCharacter } from "./characterAdapter";
import { personalAccess } from "./personalAccess";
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
  const match = location.hash.match(/^#character=(.*)$/);
  if (match) history.replaceState(null, "", "/");
  const access = personalAccess(
    match
      ? /^[a-f0-9]{64}$/.test(match[1] ?? "")
        ? match[1]
        : "invalid"
      : undefined,
  );
  const personalProfile = createProfileAdapter();
  const Account = {
    props: {
      session: { type: String, required: true as const },
      recheck: { type: Function, required: true as const },
    },
    setup(props: { session: string; recheck: () => void }) {
      const binding = access.bind(props.session);
      provide(characterSourceKey, personalCharacter(binding));
      provide(
        profileSourceKey,
        personalProfile(props.session, () =>
          binding.notify({ kind: "expired" }),
        ),
      );
      watch(access.state, (current) => {
        if (
          current === "expired" &&
          navigator.onLine &&
          hasProfileWork(props.session)
        )
          props.recheck();
      });
      function navigation(e: Event) {
        if (!e.isTrusted) return;
        if (
          access.profilePosition.value !== undefined &&
          (e.type === "input" ||
            (e.type === "click" &&
              e.target instanceof Element &&
              e.target.closest("button")))
        ) {
          void access.interact(recordActivity);
          return;
        }
        if (!access.loaded.value || e.type === "input") return;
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
          !(e.target instanceof Element && e.target.closest(".masthead button"))
        )
          return;
        if (
          e.type === "touchend" &&
          !(
            e.target instanceof Element &&
            e.target.closest("main") &&
            !e.target.closest("button")
          )
        )
          return;
        void access.interact(recordActivity);
      }
      const events = ["click", "keydown", "touchend", "wheel", "input"];
      for (const event of events)
        document.addEventListener(event, navigation, { passive: true });
      viewing.value = true;
      onUnmounted(() => {
        for (const event of events)
          document.removeEventListener(event, navigation);
        viewing.value = false;
      });
      const content = () =>
        access.state.value
          ? h(AccountEntry, {
              state: access.state.value,
              onBack: access.state.value === "expired" ? props.recheck : reset,
            })
          : [
              access.interrupted.value && access.loaded.value
                ? h(ConnectionNotice)
                : null,
              h(AsyncCharacterSheet),
            ];
      return () => {
        const available = access.loaded.value || access.state.value === "empty";
        return h(
          ProfileNavigation,
          {
            available,
            offline: access.offline.value,
            position: available ? access.profilePosition.value : undefined,
            onOpen(position: number) {
              access.profilePosition.value = position;
              void access.interact(recordActivity);
            },
            onClose() {
              access.profilePosition.value = undefined;
              void access.interact(recordActivity);
            },
          },
          {
            default: content,
            profile: ({ back }: { back: () => void }) =>
              h(AsyncAccountProfile, { onBack: back }),
          },
        );
      };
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
                session,
                recheck,
              }: {
                session: string;
                recheck: () => void;
              }) =>
                h(Account, {
                  key: session + access.revision.value,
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
