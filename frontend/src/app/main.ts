import { PiniaColada } from "@pinia/colada";
import { createPinia } from "pinia";
import { createApp, h, watchEffect } from "vue";
import { createRouter, createWebHashHistory, RouterView } from "vue-router";
import PlayFrame from "./PlayFrame.vue";
import Home from "./Home.vue";
import {
  AsyncCharacterSheet,
  characterSourceKey,
  createSheetI18n,
} from "@/features/character-sheet/ui";
import {
  AsyncNameSearch,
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
const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: "/", component: Home },
    { path: "/search", component: AsyncNameSearch },
    { path: "/sheet", component: AsyncCharacterSheet },
    {
      path: "/catalogue",
      component: AsyncCatalogue,
      props: () => ({ restore: history.state?.restore, onOpen: openCategory }),
    },
    ...(["spell", "class"] as const).map((category) => ({
      path: "/catalogue/" + category,
      component: AsyncCatalogue,
      props: { category, onBack: backToCategories },
    })),
    { path: "/:pathMatch(.*)*", redirect: "/" },
  ],
  scrollBehavior: () => ({ top: 0 }),
});
const i18n = createSheetI18n(navigator.language);
const current = router.currentRoute;
watchEffect(() => {
  document.documentElement.lang = i18n.global.locale.value;
  const path = current.value.path;
  document.title =
    path === "/sheet"
      ? i18n.global.t("title")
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
    h(RouterView, { key: current.value.path }),
  ),
)
  .use(router)
  .use(i18n)
  .use(createPinia())
  .use(PiniaColada)
  .provide(catalogueSourceKey, catalogueAdapter)
  .provide(characterSourceKey, characterAdapter)
  .mount("#app");
