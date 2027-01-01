<script setup lang="ts">
import { useI18n } from "vue-i18n";
import type { LevelDraft, LevelView } from "./levelViewModel";
const props = defineProps<{ view: LevelView }>();
const { t, locale } = useI18n({
  useScope: "local",
  messages: {
    de: {
      title: "Stufe {n}",
      old: "Ursprünglich",
      saved: "Gespeichert",
      input: "Eingabe",
      fixed: "Festwert",
      roll: "Wurf",
      adjust: "Anpassung",
      blocked:
        "Die Stufenfolge hat sich geändert. Prüfe die gespeicherten Stufen, bevor du die Änderung neu eingibst.",
    },
    en: {
      title: "Level {n}",
      old: "Original",
      saved: "Saved",
      input: "Input",
      fixed: "Fixed amount",
      roll: "Roll",
      adjust: "Adjustment",
      blocked:
        "The level order changed. Check the saved levels before entering the change again.",
    },
  },
});
function describe(row: LevelDraft | undefined, number: number) {
  if (!row) return "–";
  const name =
    props.view.choices.find((c) => c.id === row.classId)?.[
      locale.value.startsWith("de") ? "de" : "en"
    ] ?? "–";
  if (number === 1) return name;
  return [
    name,
    t(row.fixed ? "fixed" : "roll") + " " + (row.roll || "–"),
    t("adjust") + " " + (row.adjustment || "–"),
    ...Object.entries(row.increases ?? {}).map(
      ([key, n]) => t("ability." + key + ".label") + " +" + n,
    ),
  ].join(" · ");
}
</script>
<template>
  <div
    v-for="row in view.comparison?.changes"
    :key="row.number"
    class="level-comparison"
  >
    <strong>{{ t("title", { n: row.number }) }}</strong>
    <div>{{ t("old") }} · {{ describe(row.original, row.number) }}</div>
    <div>{{ t("saved") }} · {{ describe(row.current, row.number) }}</div>
    <div>{{ t("input") }} · {{ describe(row.input, row.number) }}</div>
  </div>
  <p v-if="!view.comparison?.rows" role="alert">{{ t("blocked") }}</p>
</template>
<style scoped>
.level-comparison {
  margin-block: var(--space-md);
  overflow-wrap: anywhere;
}
</style>
