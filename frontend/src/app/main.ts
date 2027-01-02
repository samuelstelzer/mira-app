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
import CreationRecovery from "./CreationRecovery.vue";
import {
  discardPlay,
  reconcileCharacter,
  createSheetTab,
  saveCharacter,
  hasCreation,
} from "./characterAdapter";
import { personalAccess } from "./personalAccess";
import {
  AsyncCharacterSheet,
  AsyncFirstSave,
  characterSourceKey,
  createSheetI18n,
} from "@/features/character-sheet/ui";
import { AsyncSignIn, sessionSourceKey } from "@/features/auth/ui";
import {
  createSessionAdapter,
  sessionAdapter,
  entryWarning,
  recordActivity,
} from "./sessionAdapter";
import type {
  LevelViewModel,
  CharacterDraftViewModel,
  SaveStateViewModel,
  FirstSaveInput,
  SavedEntryViewModel,
} from "@/features/character-sheet";
import ConnectionNotice from "./ConnectionNotice.vue";
import {
  type RouteLocationNormalized,
  createRouter,
  createWebHashHistory,
  RouterView,
} from "vue-router";
import Home from "./Home.vue";
import {
  AsyncNameSearch,
  AsyncPublishedRule,
  AsyncCatalogue,
  catalogueSourceKey,
} from "@/features/catalogue/ui";
import type { Category } from "@/features/catalogue";
import { catalogueAdapter } from "./catalogueAdapter";
import "./theme.scss";

const i18n = createSheetI18n(navigator.language);
const viewing = shallowRef(false);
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
  history.replaceState(null, "", "/sheet");
  startView.value = undefined;
}
let app: ReturnType<typeof createApp> | undefined;
// Hash navigation remounts the app, but outstanding edits belong to the document.
const tab = createSheetTab();
function stop() {
  app?.unmount();
  app = undefined;
}
function reset() {
  if (!app) return;
  stop();
  history.replaceState(null, "", "/sheet");
  startPersonal();
}
function startPersonal() {
  const draft = shallowRef<CharacterDraftViewModel>();
  const saveState = shallowRef<SaveStateViewModel>();
  const creationRevision = shallowRef(0);
  const storageError = shallowRef(false);
  const warning = entryWarning();
  let submission: string | undefined;
  const review = shallowRef(false);
  function discard() {
    review.value = false;
    submission = undefined;
    draft.value = undefined;
    saveState.value = undefined;
    storageError.value = false;
    try {
      warning.clear();
    } catch {
      // An unreadable marker still triggers the conservative sign-out warning.
    }
  }
  const match = location.hash.match(/^#character=(.*)$/);
  if (match || location.hash === "#/sheet")
    history.replaceState(null, "", "/sheet");
  const access = personalAccess<SavedEntryViewModel>(
    discardPlay,
    match
      ? /^[a-f0-9]{64}$/.test(match[1] ?? "")
        ? match[1]
        : "invalid"
      : undefined,
    undefined,
    discard,
    () => {
      if (!draft.value) return false;
      if (review.value) return "review";
      if (saveState.value !== "saving" && saveState.value !== "unknown")
        saveState.value = "conflict";
      return true;
    },
  );
  const Account = {
    props: {
      covered: Boolean,
      session: { type: String, required: true as const },
      recheck: { type: Function, required: true as const },
    },
    setup(props: { covered: boolean; session: string; recheck: () => void }) {
      const binding = access.bind(props.session, () => {
        if (sessions.exit.hasWork(props.session)) props.recheck();
      });
      const source = tab.character(binding, sessions.creationKey);
      const online = shallowRef(navigator.onLine);
      const pending = shallowRef(hasCreation(props.session));
      function sync() {
        online.value = navigator.onLine;
        const wasPending = pending.value;
        pending.value = hasCreation(props.session);
        if (
          wasPending &&
          !pending.value &&
          !draft.value &&
          access.state.value === "empty"
        )
          access.refreshEntry(props.session);
      }
      // Storage events only reach other documents. A sign-out warning can
      // remount this account while its previous instance awaits a reply.
      watch(creationRevision, sync, { flush: "sync" });
      for (const event of ["online", "offline", "storage"])
        addEventListener(event, sync);
      onUnmounted(() => {
        for (const event of ["online", "offline", "storage"])
          removeEventListener(event, sync);
      });
      let justSubmitted = false;
      source.create = async (input: FirstSaveInput) => {
        const id = props.session;
        const original = draft.value;
        if (
          !original ||
          props.covered ||
          !access.canSave(id) ||
          pending.value ||
          !navigator.onLine ||
          ["saving", "unknown", "conflict"].includes(saveState.value ?? "")
        )
          return;
        saveState.value = "saving";
        const result = await saveCharacter(
          id,
          input,
          sessions.creationKey,
          (raw) => {
            if (original === draft.value) submission = raw;
          },
        );
        creationRevision.value++;
        if (original !== draft.value) return;
        justSubmitted = result === "unknown";
        if (result !== "unknown") submission = undefined;
        if (typeof result === "object") {
          access.open(id, result.reference);
          return;
        }
        if (result === "expired") {
          saveState.value = undefined;
          access.expire(id);
          return;
        }
        if (result === "conflict") access.refreshEntry(id);
        // A competing tab owns the pending request. Follow its storage events.
        saveState.value =
          result === "offline" || result === "pending" ? undefined : result;
      };
      provide(characterSourceKey, source);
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
        // Local previews and sign-out decisions must not renew the session.
        if (
          e.target instanceof Element &&
          e.target.closest("[data-damage], [data-session-entry]")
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
              ".masthead button, main:not(.request-state) button:not([data-session-retry])",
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
          if (saveState.value !== "conflict") saveState.value = undefined;
        } catch {
          storageError.value = true;
        }
      }
      async function recover(signal: AbortSignal) {
        const id = props.session;
        if (!navigator.onLine || document.hidden || props.covered) return;
        const result = await reconcileCharacter(
          id,
          sessions.read,
          signal,
          sessions.creationKey,
          submission,
        );
        if (signal.aborted || props.covered || result === "unknown") return;
        if (result === "expired") {
          access.expire(id);
          return;
        }
        creationRevision.value++;
        submission = undefined;
        // A confirmed direct or resumed target keeps priority over a
        // successful background receipt for another character.
        if (
          binding.target &&
          (result === "settled" ||
            result === "removed" ||
            "reference" in result)
        ) {
          access.open(id, binding.target);
          return;
        }
        if (result === "settled" || result === "removed") {
          access.open(id);
          return;
        }
        if ("reference" in result) {
          access.open(id, result.reference);
          return;
        }
        if (!draft.value) {
          const { name, baseAbilities } = result.input;
          const values = Object.fromEntries(
            Object.entries(baseAbilities).map(([key, value]) => [
              key,
              String(value),
            ]),
          );
          draft.value = {
            name,
            rules: true,
            recordedMaximum: result.input.recordedMaximum?.toString(),
            language: result.input.language,
            ...values,
            levels: result.input.levels?.map(
              ({
                id,
                classId,
                hitPointMethod,
                hitPointRoll,
                hitPointRollAdjustment,
              }) => ({
                fixed: hitPointMethod === "fixed",
                id,
                classId,
                roll:
                  typeof hitPointRoll === "number" ? String(hitPointRoll) : "",
                adjustment:
                  typeof hitPointRollAdjustment === "number"
                    ? String(hitPointRollAdjustment)
                    : "",
              }),
            ),
          };
          try {
            warning.update(id, true);
          } catch {
            storageError.value = true;
          }
        }
        saveState.value = result.reason;
        if (binding.target) review.value = true;
        else access.restoreEntry(id);
      }
      const checking = shallowRef(false);
      const retry = shallowRef<() => void>();
      watch(
        () =>
          !props.covered &&
          (binding.target === undefined || access.loaded.value) &&
          ((pending.value && !draft.value) || saveState.value === "unknown") &&
          access.state.value !== "expired" &&
          access.state.value !== "denied",
        (ready, _, cleanup) => {
          if (!ready) return;
          const controller = new AbortController();
          let timer: ReturnType<typeof setTimeout>;
          let delay = 5000;
          async function check() {
            if (checking.value || controller.signal.aborted) return;
            clearTimeout(timer);
            checking.value = true;
            try {
              await recover(controller.signal);
            } finally {
              if (!controller.signal.aborted) {
                checking.value = false;
                timer = setTimeout(check, delay);
                delay = Math.min(delay * 2, 60000);
              }
            }
          }
          retry.value = check;
          addEventListener("online", check);
          document.addEventListener("visibilitychange", check);
          timer = setTimeout(check, justSubmitted ? delay : 0);
          justSubmitted = false;
          cleanup(() => {
            removeEventListener("online", check);
            document.removeEventListener("visibilitychange", check);
            controller.abort();
            clearTimeout(timer);
            checking.value = false;
            retry.value = undefined;
          });
        },
        { immediate: true },
      );
      return () => [
        review.value && !props.covered && access.loaded.value
          ? h(CreationRecovery, {
              checking: false,
              review: true,
              onRetry: () => {
                review.value = false;
                access.restoreEntry(props.session);
              },
            })
          : retry.value
            ? h(CreationRecovery, {
                checking: checking.value,
                onRetry: retry.value,
              })
            : null,
        !props.covered &&
        access.interrupted.value &&
        (access.loaded.value || access.state.value === "empty")
          ? h(ConnectionNotice)
          : null,
        access.state.value === "empty" &&
        access.entryRefresh.value === "account"
          ? h(AsyncCharacterSheet, {
              entryRefresh: true,
              covered: props.covered,
            })
          : null,
        access.state.value
          ? h(
              AsyncFirstSave,
              { draft: draft.value },
              {
                default: ({
                  save,
                  levels,
                }: {
                  levels: LevelViewModel;
                  save: (draft: CharacterDraftViewModel) => Promise<void>;
                }) =>
                  h(AccountEntry, {
                    onSave: save,
                    levels,
                    pending: pending.value,
                    saveState: saveState.value,
                    unavailable: pending.value
                      ? "peer"
                      : !online.value
                        ? "offline"
                        : access.entryRefresh.value
                          ? "refreshing"
                          : undefined,
                    comparison: access.comparison.value?.saved,
                    state: access.state.value ?? "expired",
                    draft:
                      access.state.value === "empty" ? draft.value : undefined,
                    storageError: storageError.value,
                    onEdit: edit,
                    onDiscard: () =>
                      saveState.value === "conflict"
                        ? access.open(props.session)
                        : discard(),
                    onBack:
                      access.state.value === "expired" ? props.recheck : reset,
                  }),
              },
            )
          : h(AsyncCharacterSheet, {
              covered: props.covered,
              pending: pending.value,
            }),
      ];
    },
  };
  const sessions = createSessionAdapter(access.checked);
  app = createApp({
    setup() {
      addEventListener("online", access.reconnect);
      onUnmounted(() => {
        removeEventListener("online", access.reconnect);
        access.dispose();
      });
      watchEffect(() => {
        document.documentElement.lang = i18n.global.locale.value;
        document.title = viewing.value
          ? i18n.global.t("title")
          : i18n.global.locale.value === "de"
            ? "Mira · Anmeldung"
            : "Mira · Sign in";
      });

      return () =>
        h(PlayFrame, { home: true }, () =>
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
    .provide(sessionSourceKey, sessions);
  app.mount("#app");
}

function startPublic() {
  function openCategory(category: Category) {
    // The overview can restore its position only after the new counts arrive.
    history.replaceState(
      { ...history.state, restore: { category, top: scrollY } },
      "",
    );
    void router.push({
      path: "/catalogue/" + category,
      state: { fromCatalogue: true },
    });
  }
  function backToCategories() {
    if (history.state?.fromCatalogue) router.back();
    else void router.replace("/catalogue");
  }
  function openCatalogueRule(id: string) {
    history.replaceState(
      { ...history.state, choice: { id, top: scrollY } },
      "",
    );
    void router.push({
      name: "catalogue-rule",
      params: { id },
      state: { listDepth: 1, readingId: crypto.randomUUID() },
    });
  }
  function openRule(id: string, input: string) {
    history.replaceState(
      { ...history.state, search: { id, input, top: scrollY } },
      "",
    );
    void router.push({
      name: "rule",
      params: { id },
      state: { listDepth: 1, readingId: crypto.randomUUID() },
    });
  }
  function openVariant(id: string, readingTop: number) {
    const catalogue = current.value.name === "catalogue-rule";
    const depth = history.state?.listDepth;
    history.replaceState({ ...history.state, readingTop }, "");
    void router.push({
      name: catalogue ? "catalogue-rule" : "rule",
      params: { id },
      state: {
        previousVariant: true,
        listDepth: depth ? depth + 1 : 0,
        readingId: history.state?.readingId,
      },
    });
  }
  function backFromRule() {
    if (history.state?.listDepth || history.state?.previousVariant)
      router.back();
    else
      void router.replace(
        current.value.name === "catalogue-rule" ? "/catalogue" : "/search",
      );
  }
  const router = createRouter({
    history: createWebHashHistory(),
    routes: [
      { path: "/", component: Home },
      {
        path: "/search",
        component: AsyncNameSearch,
        props: () => ({ restore: history.state?.search, onOpen: openRule }),
      },
      ...(["rule", "catalogue-rule"] as const).map((name) => ({
        path: name === "rule" ? "/rule/:id" : "/catalogue/rule/:id",
        name,
        component: AsyncPublishedRule,
        props: (route: RouteLocationNormalized) => ({
          id: route.params.id,
          catalogue: name === "catalogue-rule",
          fromCategory: name === "catalogue-rule" && !!history.state?.listDepth,
          fromSearch: name === "rule" && !!history.state?.listDepth,
          previousVariant: history.state?.previousVariant,
          readingTop: history.state?.readingTop,
          readingId: history.state?.readingId,
          onVariant: openVariant,
          onBack: backFromRule,
          onResults: () => router.go(-history.state.listDepth),
        }),
      })),
      {
        path: "/catalogue",
        component: AsyncCatalogue,
        props: () => ({
          restore: history.state?.restore,
          onOpen: openCategory,
        }),
      },
      ...(["spell", "class"] as const).map((category) => ({
        path: "/catalogue/" + category,
        component: AsyncCatalogue,
        props: () => ({
          category,
          choice: history.state?.choice,
          onRead: openCatalogueRule,
          onBack: backToCategories,
        }),
      })),
      { path: "/:pathMatch(.*)*", redirect: "/" },
    ],
    scrollBehavior: (to) =>
      (to.name === "rule" || to.name === "catalogue-rule") &&
      history.state?.readingTop !== undefined
        ? false
        : { top: 0 },
  });
  const current = router.currentRoute;
  app = createApp({
    setup() {
      // A peer may start sign-out while this tab is reading public material.
      const stopObserving = sessionAdapter.exit.observe(navigate, () => {});
      onUnmounted(() => {
        stopObserving();
        router.options.history.destroy();
      });
      watchEffect(() => {
        document.documentElement.lang = i18n.global.locale.value;
        const path = current.value.path;
        document.title =
          path.startsWith("/rule/") || path.startsWith("/catalogue/rule/")
            ? i18n.global.locale.value === "de"
              ? "Mira · Regel"
              : "Mira · Rule"
            : path === "/search"
              ? i18n.global.locale.value === "de"
                ? "Mira · Namenssuche"
                : "Mira · Name search"
              : path.startsWith("/catalogue")
                ? i18n.global.locale.value === "de"
                  ? "Mira · Nachschlagewerk"
                  : "Mira · Compendium"
                : "Mira";
      });

      return () =>
        h(PlayFrame, { home: current.value.path !== "/" }, () =>
          h(RouterView, {
            key: current.value.name ?? current.value.path,
          }),
        );
    },
  })
    .use(router)
    .use(i18n)
    .use(createPinia())
    .use(PiniaColada)
    .provide(catalogueSourceKey, catalogueAdapter);
  app.mount("#app");
}
function signOutPending() {
  try {
    return !!sessionAdapter.exit.pending();
  } catch {
    // Public material needs no browser storage. Personal entry checks it again.
    return false;
  }
}
let personal = false;
function navigate() {
  const hash = location.hash;
  const registration = hash.startsWith("#register=");
  const character = hash.startsWith("#character=");
  const requested =
    registration ||
    character ||
    hash === "#/sheet" ||
    (!hash &&
      (location.pathname === "/sheet" ||
        !!history.state?.registration ||
        !!startView.value));
  // Keep the lock, manual retry and reconnect handler until sign-out is confirmed.
  const next = requested || signOutPending();
  if (next && !requested) history.replaceState(null, "", "/sheet");
  if (app && personal === next && !registration && !character) return;
  stop();
  personal = next;
  if (registration) {
    history.replaceState(null, "", "/");
    startView.value = { token: hash.slice("#register=".length) };
  } else if (hash) startView.value = undefined;
  if (personal) startPersonal();
  else {
    if (location.pathname === "/sheet")
      history.replaceState(null, "", "/" + hash);
    startPublic();
  }
}
// Intercept private fragments before the public router can record them.
addEventListener("popstate", navigate, true);
addEventListener("hashchange", navigate);
addEventListener("pagehide", () => {
  if (personal && !startView.value) history.replaceState(null, "", "/sheet");
  stop();
  tab.release();
  startView.value = undefined;
});
addEventListener("pageshow", () => {
  if (!app) {
    startView.value = initialRegistration();
    navigate();
  }
});
navigate();
