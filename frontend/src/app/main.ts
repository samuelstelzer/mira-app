import { PiniaColada } from "@pinia/colada";
import { createPinia } from "pinia";
import { createApp, h, watchEffect } from "vue";
import { createRouter, createWebHashHistory, RouterView } from "vue-router";
import type { SheetPageViewModel } from "@/features/character-sheet";
import PlayFrame from "./PlayFrame.vue";
import {
  AsyncCharacterSheet,
  characterSourceKey,
  createSheetI18n,
} from "@/features/character-sheet/ui";
import { characterAdapter } from "./characterAdapter";
import "./theme.scss";

const i18n = createSheetI18n(navigator.language);
watchEffect(() => {
  document.documentElement.lang = i18n.global.locale.value;
  document.title = i18n.global.t("title");
});

const history = createWebHashHistory();
const router = createRouter({
  history,
  routes: [
    {
      path: "/",
      name: "overview",
      component: AsyncCharacterSheet,
      props: { page: "overview" },
    },
    {
      path: "/spells",
      name: "spells",
      component: AsyncCharacterSheet,
      props: { page: "spells" },
    },
    {
      path: "/spells/:spellId/:classId/:grantKey",
      name: "spell",
      component: AsyncCharacterSheet,
      props: (route) => ({ page: route.params }),
    },
  ],
  scrollBehavior: (_to, _from, saved) => saved ?? { top: 0 },
});

function navigate(page: SheetPageViewModel) {
  const current = router.currentRoute.value.name;
  if (typeof page === "object") {
    const { spellId, classId, grantKey } = page;
    return router.push({
      name: "spell",
      params: { spellId, classId, grantKey },
      replace: current === "spell",
      state: {
        fromList: current === "spells" || history.state.fromList === true,
      },
    });
  }
  if (current === "overview" && page === "spells")
    return router.push({ name: page, state: { fromOverview: true } });
  if (
    (page === "spells" && history.state.fromList) ||
    (page === "overview" && history.state.fromOverview)
  )
    return router.back();
  return router.replace({ name: page });
}

createApp(() =>
  h(PlayFrame, null, () => h(RouterView, { "onUpdate:page": navigate })),
)
  .use(router)
  .use(i18n)
  .use(createPinia())
  .use(PiniaColada)
  .provide(characterSourceKey, characterAdapter)
  .mount("#app");
