<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { isBloodied } from "./isBloodied";

defineProps<{ current: number | null; maximum: number }>();
const { t } = useI18n();
</script>

<template>
  <section>
    <span>{{ t("hitPoints") }}</span>
    <strong>{{ current ?? t("unknown") }} / {{ maximum }}</strong>
    <progress
      v-if="current !== null"
      :aria-label="t('hitPoints')"
      :value="current"
      :max="maximum"
    />
    <span v-if="isBloodied(current, maximum)" class="bloodied">
      {{ t("bloodied") }}
    </span>
  </section>
</template>

<style scoped lang="scss">
section {
  display: grid;
  grid-template-columns: 1fr auto;
  align-items: baseline;
  gap: 0.75rem;
  margin-top: var(--space-lg);
}
strong {
  font: var(--font-value);
  font-variant-numeric: tabular-nums;
}
progress {
  grid-column: 1 / -1;
  width: 100%;
  accent-color: var(--color-accent);
}
.bloodied {
  grid-column: 1 / -1;
  justify-self: start;
  border: 1px solid currentColor;
  color: var(--color-warning);
  padding: 0.2rem var(--space-sm);
  font-weight: bold;
}
</style>
