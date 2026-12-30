import { PiniaColada } from "@pinia/colada";
import { createPinia } from "pinia";
import { createApp, h, watchEffect } from "vue";
import {
  createRouter,
  createWebHashHistory,
  RouterView,
  type RouteLocationNormalized,
} from "vue-router";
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
function spellPage({ params }: RouteLocationNormalized) {
  return {
    page: { ...params, sourceStep: Number(history.state.sourceStep ?? 0) },
  };
}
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
      path: "/spells/:spellId/feat/:acquisitionId/:grantKey",
      name: "featSpell",
      component: AsyncCharacterSheet,
      props: spellPage,
    },
    {
      path: "/spells/:spellId/:classId/:grantKey",
      name: "spell",
      component: AsyncCharacterSheet,
      props: spellPage,
    },
  ],
  scrollBehavior: (_to, _from, saved) => saved ?? { top: 0 },
});

function navigate(page: SheetPageViewModel) {
  const current = router.currentRoute.value.name;
  if (typeof page === "object") {
    const { spellId, classId, acquisitionId, grantKey } = page;
    const reading = current === "spell" || current === "featSpell";
    const switching =
      reading && router.currentRoute.value.params.spellId === spellId;
    const depth = Number(history.state.listDepth ?? 0);
    return router.push({
      name: acquisitionId ? "featSpell" : "spell",
      params: acquisitionId
        ? { spellId, acquisitionId, grantKey }
        : { spellId, classId, grantKey },
      replace: reading && !switching,
      state: {
        sourceStep: switching ? Number(history.state.sourceStep ?? 0) + 1 : 0,
        listDepth:
          current === "spells" ? 1 : switching && depth ? depth + 1 : depth,
      },
    });
  }
  if (current === "overview" && page === "spells")
    return router.push({ name: page, state: { fromOverview: true } });
  if (page === "spells" && history.state.listDepth)
    return router.go(-Number(history.state.listDepth));
  if (page === "overview" && history.state.fromOverview) return router.back();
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
