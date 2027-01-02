<script setup lang="ts">
import { useI18n } from "vue-i18n";
import type { ArmorDetails } from "@/features/character-sheet/overview/characterSheetViewModel";
defineProps<{ armor: ArmorDetails }>();
const { t } = useI18n({
  useScope: "local",
  messages: {
    de: {
      calculated: "Berechnete RK",
      total: "Persönlicher Gesamtwert",
      modifier: "Bonus oder Abzug",
      unknown: "Quelle unbekannt",
    },
    en: {
      calculated: "Calculated AC",
      total: "Personal total",
      modifier: "Bonus or penalty",
      unknown: "Unknown source",
    },
  },
});
</script>
<template>
  <p class="armor-details">
    {{ t("calculated") }} ·
    <template v-for="(step, i) in armor.steps" :key="i"
      >{{ i && step.value >= 0 ? " + " : " " }}{{ step.value }}</template
    >
    = {{ armor.calculated }}
    <template v-if="armor.adjustment"
      ><br /><strong
        >{{ t(armor.adjustment.kind) }}
        {{
          armor.adjustment.kind === "modifier" && armor.adjustment.value >= 0
            ? "+"
            : ""
        }}{{ armor.adjustment.value }}</strong
      >
      · {{ armor.adjustment.source || t("unknown") }}</template
    >
  </p>
</template>
<style scoped>
p {
  font: var(--font-small);
  overflow-wrap: anywhere;
  margin: var(--space-sm) 0 0;
}
strong {
  color: var(--color-primary);
}
</style>
