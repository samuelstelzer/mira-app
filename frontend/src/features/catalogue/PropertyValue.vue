<script setup lang="ts">
import type { MeasuredValue } from "./propertyViewModel";
defineProps<{
  field: MeasuredValue;
  language: "de" | "en";
  unit?: string;
  signed?: boolean;
}>();
const gaps = {
  de: {
    unknown: "Unbekannt",
    restricted: "Nicht freigegeben",
    disputed: "Strittig",
    absent: "Keine Angabe",
    varies: "Je nach Variante",
  },
  en: {
    unknown: "Unknown",
    restricted: "Restricted",
    disputed: "Disputed",
    absent: "Not specified",
    varies: "Depends on variant",
  },
};
</script>
<template>
  <span v-if="'value' in field" class="amount"
    >{{ signed && field.value >= 0 ? "+" : ""
    }}{{
      language === "de" ? String(field.value).replace(".", ",") : field.value
    }}<small v-if="unit">&nbsp;{{ unit }}</small></span
  >
  <span v-else class="gap">{{ gaps[language][field.status] }}</span>
</template>
<style scoped lang="scss">
.amount {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  font-weight: var(--reading-emphasis);
}
small,
.gap {
  font: var(--font-small);
}
.gap {
  display: inline-block;
  max-width: 100%;
  hyphens: auto;
  overflow-wrap: anywhere;
  line-height: 1.35;
  vertical-align: middle;
}
</style>
