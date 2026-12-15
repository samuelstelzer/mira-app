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
  padding: clamp(1rem, 3vw, 2rem);
  background: linear-gradient(120deg, var(--color-surface), var(--color-glow));
}
strong {
  font-variant-numeric: tabular-nums;
  font-size: clamp(1.5rem, 3vw, 2.5rem);
  font-weight: normal;
}
progress {
  grid-column: 1 / -1;
  width: 100%;
  accent-color: var(--color-accent);
}
.label {
  margin: 0;
  color: var(--color-primary);
  font: 600 0.8rem / 1.4 var(--font-ui);
  text-transform: uppercase;
  letter-spacing: 0.12em;
  overflow-wrap: anywhere;
}

@media (max-width: 30rem) {
  section {
    grid-template-columns: minmax(0, 1fr);
    gap: 0.4rem;
  }
}
</style>
