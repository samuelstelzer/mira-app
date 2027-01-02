<script setup lang="ts">
import { useI18n } from "vue-i18n";
import type { LevelSummary, LevelView } from "./levelViewModel";
const props = defineProps<{
  summary: LevelSummary;
  choices: LevelView["choices"];
  preview?: boolean;
}>();
const { t, locale } = useI18n({
  useScope: "local",
  messages: {
    de: {
      total: "Stufe {n}",
      die: "W",
      proficiency: "Übungsbonus",
      hp: "Max. Trefferpunkte",
      fixed: "Stufe {n} · Festwert {amount}",
      gaps: "Offene Zuwächse",
      preview: "Vorschau",
      trail: "Spurensuche",
      attack: "Zusätzlicher Angriff",
      oath: "Eid",
      pact: "Pakt",
      invocation: "Anrufung",
      stealth: "Hinterhalt",
      dodge: "Ausweichen",
    },
    en: {
      total: "Level {n}",
      die: "d",
      proficiency: "Proficiency",
      hp: "Maximum hit points",
      fixed: "Level {n} · Fixed amount {amount}",
      gaps: "Open gains",
      preview: "Preview",
      trail: "Tracking",
      attack: "Extra attack",
      oath: "Oath",
      pact: "Pact",
      invocation: "Invocation",
      stealth: "Ambush",
      dodge: "Dodge",
    },
  },
});
function name(id: string) {
  return props.choices.find((c) => c.id === id)?.[
    locale.value.startsWith("de") ? "de" : "en"
  ];
}
</script>
<template>
  <div class="level-summary">
    <strong
      >{{ preview ? t("preview") + " · " : ""
      }}{{ t("total", { n: summary.total }) }} · {{ t("proficiency") }} +{{
        summary.proficiency
      }}</strong
    >
    <div v-for="row in summary.classes" :key="row.id">
      {{ name(row.id) }} {{ row.count }} · {{ row.count }}{{ t("die")
      }}{{ row.die }}
      <small>{{
        summary.grants
          .filter((g) => g.classId === row.id)
          .map((g) => t(g.key) + " (" + g.level + ")")
          .join(" · ")
      }}</small>
    </div>
    <span v-for="entry in summary.fixed" :key="entry.level">{{
      t("fixed", { n: entry.level, amount: entry.amount })
    }}</span>
    <span v-if="summary.unknown">{{ t("gaps") }} · {{ summary.unknown }}</span>
    <span v-if="summary.hp !== undefined"
      >{{ t(summary.recordedMaximum ? "calculatedHP" : "hp") }} ·
      {{ summary.hp }}</span
    >
    <span v-if="summary.recordedMaximum"
      >{{ t("personalHP") }} · {{ summary.recordedMaximum }}</span
    >
  </div>
</template>
<style scoped lang="scss">
.level-summary {
  box-sizing: border-box;
  max-width: 38rem;
  margin: var(--space-sm) auto;
  padding: var(--space-md);
  background: var(--panel-background);
  border: var(--panel-border);
  border-radius: var(--radius-control);
  font: var(--font-control);
  overflow-wrap: anywhere;
}
strong {
  color: var(--color-primary);
}
div + div,
strong + div {
  margin-top: var(--space-sm);
}
small,
span {
  display: block;
  font: var(--font-small);
}
</style>
