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
import { createSheetTab } from "./characterAdapter";
import { personalAccess } from "./personalAccess";
import {
  AsyncCharacterSheet,
  characterSourceKey,
  createSheetI18n,
} from "@/features/character-sheet/ui";
import { AsyncSignIn, sessionSourceKey } from "@/features/auth/ui";
import {
  createSessionAdapter,
  recordActivity,
  sessionAdapter,
} from "./sessionAdapter";
import ConnectionNotice from "./ConnectionNotice.vue";
import {
  type RouteLocationNormalized,
  createRouter,
  createWebHashHistory,
  RouterView,
} from "vue-router";
import Home from "./Home.vue";
import {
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
  const match = location.hash.match(/^#character=(.*)$/);
  if (match || location.hash === "#/sheet")
    history.replaceState(null, "", "/sheet");
  const access = personalAccess(
    match
      ? /^[a-f0-9]{64}$/.test(match[1] ?? "")
        ? match[1]
        : "invalid"
      : undefined,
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
        tab.character(
          access.bind(props.session, () => {
            if (sessions.exit.hasWork(props.session)) props.recheck();
          }),
        ),
      );
      watch(
        () => props.covered,
        (hidden) => {
          if (hidden) access.loaded.value = false;
        },
      );
      function navigation(e: Event) {
        if (props.covered || !e.isTrusted || !access.loaded.value) return;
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
              h(AsyncCharacterSheet, { covered: props.covered }),
            ];
    },
  };
  const sessions = createSessionAdapter(access.checked);
  app = createApp({
    setup() {
      onUnmounted(access.dispose);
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
  function editLookup(input: string, category?: Category, caret?: number) {
    // Update this entry in place. Only opening a detail records a selected row.
    history.replaceState(
      {
        ...history.state,
        search: null,
        choice: null,
        restore: null,
        draft: input ? { input, category, caret } : null,
      },
      "",
    );
  }
  function openCategory(category: Category, focusField = false) {
    const overview = current.value.path === "/catalogue";
    if (overview && !focusField) {
      // The overview can restore its position only after the new counts arrive.
      history.replaceState(
        { ...history.state, search: null, restore: { category, top: scrollY } },
        "",
      );
    }
    const target = {
      path: "/catalogue/" + category,
      state: {
        fromCatalogue:
          (overview && !focusField) || !!history.state?.fromCatalogue,
        focusField,
        draft: focusField ? history.state?.draft : null,
        choice: null,
        search: null,
      },
    };
    if (overview && !focusField) void router.push(target);
    else void router.replace(target);
  }
  function backToCategories(focusField = false) {
    if (history.state?.fromCatalogue && !focusField) router.back();
    else
      void router.replace({
        path: "/catalogue",
        state: {
          focusField: true,
          draft: focusField ? history.state?.draft : null,
          fromCatalogue: false,
          choice: null,
          search: null,
          restore: null,
        },
      });
  }
  function openCatalogueRule(id: string) {
    history.replaceState(
      { ...history.state, search: null, choice: { id, top: scrollY } },
      "",
    );
    void router.push({
      name: "catalogue-rule",
      params: { id },
      state: { listDepth: 1, readingId: crypto.randomUUID() },
    });
  }
  function openRule(id: string, input: string, category?: Category) {
    history.replaceState(
      {
        ...history.state,
        choice: null,
        restore: null,
        draft: null,
        search: { id, input, category, top: scrollY },
      },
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
  function lookupProps() {
    return {
      search: history.state?.search,
      draft: history.state?.draft,
      onEdit: editLookup,
      focusField: history.state?.focusField,
      onMatch: openRule,
      onOpen: openCategory,
      onBack: backToCategories,
    };
  }
  const router = createRouter({
    history: createWebHashHistory(),
    routes: [
      { path: "/", component: Home },
      {
        path: "/search",
        component: AsyncCatalogue,
        props: () => ({ ...lookupProps(), searchOnly: true }),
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
          ...lookupProps(),
          restore: history.state?.restore,
        }),
      },
      ...(["spell", "class", "equipment", "creature"] as const).map(
        (category) => ({
          path: "/catalogue/" + category,
          component: AsyncCatalogue,
          props: () => ({
            ...lookupProps(),
            category,
            choice: history.state?.choice,
            onRead: openCatalogueRule,
          }),
        }),
      ),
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
