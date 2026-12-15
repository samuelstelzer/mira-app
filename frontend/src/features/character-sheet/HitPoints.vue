<script setup lang="ts">
import { useI18n } from "vue-i18n";

defineProps<{ current: number | null; maximum: number }>();
const { t } = useI18n();
</script>

<template>
  <section>
    <span class="label">{{ t("hitPoints") }}</span>
    <strong>{{ current ?? t("unknown") }} / {{ maximum }}</strong>
    <progress
      v-if="current !== null"
      :aria-label="t('hitPoints')"
      :value="current"
      :max="maximum"
    />
  </section>
</template>

<style scoped lang="scss">
section {
  display: grid;
  grid-template-columns: 1fr auto;
  align-items: baseline;
  gap: 0.75rem;
  padding: clamp(var(--space-md), 3vw, var(--space-xl));
  background: var(--panel-background);
  @media (max-width: 30rem) {
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-xs);
  }
}
.label {
  color: var(--color-primary);
  font: var(--font-label);
  text-transform: uppercase;
  letter-spacing: var(--tracking-label);
  overflow-wrap: anywhere;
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
</style>
