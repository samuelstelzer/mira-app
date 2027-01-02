<script setup lang="ts">
import { provide } from "vue";
import RefreshValue from "@/shared/RefreshValue.vue";
import { refreshKey } from "@/shared/refreshKey";
import { useI18n } from "vue-i18n";
import { signedBonus } from "./signedBonus";
import { abilityNames } from "@/features/character-sheet/overview/characterSheetViewModel";
import type { PartialSheetViewModel } from "./partialSheetViewModel";

const props = defineProps<{
  sheet: PartialSheetViewModel;
  provisionalArmor?: boolean;
  provisionalSpeed?: boolean;
}>();
const { t: global, locale } = useI18n({ useScope: "global" });
provide(refreshKey, { snapshot: () => props.sheet, locale });
const { t } = useI18n({
  useScope: "local",
  messages: {
    de: {
      saved: "Gespeicherter Bogen",
      rules: "Regelsatz",
      scores: "Grundwerte",
      gaps: "Noch offen",
      origin: "Spezies und Hintergrund",
      levels: "Klasse und Stufe",
      health: "Trefferpunkte",
      known: "{n} von {max}",
      personal: "Persönliches Maximum",
      temporary: "Temporäre Trefferpunkte",
      languages: "Sprachen",
      unknownSource: "Quelle unbekannt",
      unknown: "Unbekannt",
    },
    en: {
      saved: "Saved sheet",
      rules: "Rule set",
      scores: "Base scores",
      gaps: "Still missing",
      origin: "Species and background",
      levels: "Class and level",
      health: "Hit points",
      known: "{n} of {max}",
      personal: "Personal maximum",
      temporary: "Temporary hit points",
      languages: "Languages",
      unknownSource: "Unknown source",
      unknown: "Unknown",
    },
  },
});
function bonus(value?: number) {
  return value === undefined ? t("unknown") : signedBonus(value);
}
</script>
<template>
  <main>
    <section>
      <header>
        <p>{{ t("saved") }}</p>
        <h1>{{ sheet.name }}</h1>
        <small>{{ t("rules") }} · Standard {{ sheet.edition }}</small>
      </header>
      <div v-if="sheet.recordedMaximum !== undefined" class="recorded-health">
        <h2>{{ t("health") }}</h2>
        <strong>{{
          t("known", { n: sheet.current, max: sheet.recordedMaximum })
        }}</strong>
        · {{ t("personal") }}
        <small
          >{{ t("temporary") }} · {{ sheet.temporary ?? t("unknown") }}</small
        >
      </div>
      <template v-if="sheet.languages?.length">
        <h2>{{ t("languages") }}</h2>
        <ul>
          <li v-for="(entry, index) in sheet.languages" :key="index">
            {{ entry.target }} · {{ entry.source ?? t("unknownSource") }}
          </li>
        </ul>
      </template>
      <div class="initiative">
        <span>{{ t("initiative") }}</span><strong>{{
          bonus(sheet.initiativeBonus)
        }}</strong>
      </div>
      <div class="derived">
        <span>{{ global("armorClass") }}</span>
        <strong
          ><RefreshValue :value="sheet.armorClass ?? t('unknown')" /><small
            v-if="provisionalArmor"
            >{{ global("provisional") }}</small
          ></strong
        >
      </div>
      <div class="derived">
        <span>{{ global("speed") }}</span>
        <strong
          ><RefreshValue
            :value="
              sheet.speedFeet === undefined
                ? t('unknown')
                : global('distance', { feet: sheet.speedFeet })
            "
          /><small v-if="provisionalSpeed">{{
            global("provisional")
          }}</small></strong
        >
      </div>
      <h2>{{ t("scores") }}</h2>
      <dl class="scores">
        <div v-for="key in abilityNames" :key="key">
          <dt>{{ t("ability." + key + ".label") }}</dt>
          <dd v-if="sheet.baseAbilities[key] !== undefined">
            <b>{{ sheet.baseAbilities[key] }}</b><span
              v-if="
                sheet.totals && sheet.totals[key] !== sheet.baseAbilities[key]
              "
            >
              → {{ sheet.totals[key] }}</span
            >
            <span>{{ bonus(sheet.modifiers[key]) }}</span>
          </dd>
          <dd v-else>{{ t("unknown") }}</dd>
        </div>
      </dl>
      <h2 v-if="!sheet.hasOrigin || !sheet.hasLevels || !sheet.recordedMaximum">
        {{ t("gaps") }}
      </h2>
      <ul>
        <li
          v-for="gap in [
            ...(!sheet.hasOrigin ? ['origin'] : []),
            ...(!sheet.hasLevels ? ['levels'] : []),
            ...(!sheet.recordedMaximum ? ['health'] : []),
          ]"
          :key="gap"
        >
          {{ t(gap) }}
        </li>
      </ul>
    </section>
    <slot />
  </main>
</template>
<style scoped lang="scss">
main {
  padding: var(--space-lg) var(--page-gutter);
}
section {
  max-width: 38rem;
  margin: auto;
  padding: clamp(1rem, 4vw, 2rem);
  background: var(--panel-background);
  border: var(--panel-border);
  border-radius: var(--radius-panel);
  box-shadow: var(--shadow-panel);
  overflow-wrap: anywhere;
}
.recorded-health small {
  display: block;
}
header {
  text-align: center;
}
p {
  font: var(--font-label);
  color: var(--color-success);
  margin: 0;
}
h1 {
  font: var(--font-title);
  margin: var(--space-xs) 0;
}
small,
dd,
ul {
  font: var(--font-small);
}
.derived {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-sm);
  padding-block: var(--space-sm);
  border-bottom: var(--panel-border);
  font: var(--font-message);
  strong {
    margin-inline-start: auto;
    text-align: end;
  }
  small {
    display: block;
    color: var(--color-warning);
  }
}
.initiative {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-sm);
  border-block: var(--panel-border);
  padding: var(--space-sm) 0;
  margin-top: var(--space-lg);
  font: var(--font-message);
}
strong,
dd span {
  color: var(--color-accent);
}
h2 {
  font: var(--font-message);
  color: var(--color-primary);
  margin: var(--space-lg) 0 var(--space-sm);
}
dl {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--space-sm);
  margin: 0;
}
dl div {
  text-align: center;
  background: var(--color-background);
  border-radius: var(--radius-control);
  padding: var(--space-sm) var(--space-xs);
}
dt {
  font: var(--font-label);
  color: var(--color-primary);
}
dd {
  margin: 0;
  min-height: 2.1rem;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-sm);
}
b {
  font: var(--font-message);
}
ul {
  padding-left: 1.2rem;
  margin: 0;
  line-height: 1.7;
}
@media (max-width: 32rem) {
  dl {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
