import { PiniaColada } from "@pinia/colada";
import { createPinia } from "pinia";
import { createApp, h, watchEffect } from "vue";
import {
  type RouteLocationNormalized,
  createRouter,
  createWebHashHistory,
  RouterView,
} from "vue-router";
import PlayFrame from "./PlayFrame.vue";
import Home from "./Home.vue";
import {
  AsyncCharacterSheet,
  characterSourceKey,
  createSheetI18n,
} from "@/features/character-sheet/ui";
import {
  AsyncNameSearch,
  AsyncPublishedRule,
  AsyncCatalogue,
  catalogueSourceKey,
} from "@/features/catalogue/ui";
import type { Category } from "@/features/catalogue";
import { characterAdapter } from "./characterAdapter";
import { catalogueAdapter } from "./catalogueAdapter";
import "./theme.scss";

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
  history.replaceState({ ...history.state, choice: { id, top: scrollY } }, "");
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
  if (history.state?.listDepth || history.state?.previousVariant) router.back();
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
    { path: "/sheet", component: AsyncCharacterSheet },
    {
      path: "/catalogue",
      component: AsyncCatalogue,
      props: () => ({ restore: history.state?.restore, onOpen: openCategory }),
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
const i18n = createSheetI18n(navigator.language);
const current = router.currentRoute;
watchEffect(() => {
  document.documentElement.lang = i18n.global.locale.value;
  const path = current.value.path;
  document.title =
    path === "/sheet"
      ? i18n.global.t("title")
      : path.startsWith("/rule/") || path.startsWith("/catalogue/rule/")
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

createApp(() =>
  h(PlayFrame, { home: current.value.path !== "/" }, () =>
    h(RouterView, {
      key: current.value.name ?? current.value.path,
    }),
  ),
)
  .use(router)
  .use(i18n)
  .use(createPinia())
  .use(PiniaColada)
  .provide(catalogueSourceKey, catalogueAdapter)
  .provide(characterSourceKey, characterAdapter)
  .mount("#app");
