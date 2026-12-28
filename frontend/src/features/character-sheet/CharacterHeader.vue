<script setup lang="ts">
import { useI18n } from "vue-i18n";
import RefreshValue from "@/shared/RefreshValue.vue";
defineProps<{
  portraitUrl?: string;
  name: string;
  level: number;
  maxHitPoints: number;
}>();
const { t } = useI18n();
</script>
<template>
  <header>
    <img
      v-if="portraitUrl"
      class="portrait"
      :src="portraitUrl"
      :alt="t('portrait', { name })"
    />
    <div>
      <p>
        <RefreshValue :value="level">{{ t("level", { level }) }}</RefreshValue>
      </p>
      <h1><RefreshValue :value="name" /></h1>
    </div>
    <div class="maximum">
      <span>{{ t("maxHP") }}</span>
      <strong><RefreshValue :value="maxHitPoints" /></strong>
    </div>
  </header>
</template>
<style scoped lang="scss">
header {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  gap: clamp(1rem, 2vw, 1.6rem);
  align-items: center;
  align-content: end;
  box-sizing: border-box;
  min-height: clamp(14rem, 25vw, 20rem);
  padding: var(--space-xl) clamp(1.2rem, 3vw, 2.5rem) 4rem;
  background:
    linear-gradient(0deg, var(--color-shade) 12%, transparent 92%),
    var(--color-surface) url("@mondwacht/tal.png") center / cover;
}

header:not(:has(.portrait)) {
  grid-template-columns: minmax(0, 1fr) auto;
}
.portrait {
  width: clamp(4rem, 14vw, 7rem);
  aspect-ratio: 1;
  border: 2px solid var(--color-primary);
  outline: 1px solid var(--color-primary);
  outline-offset: 4px;
  border-radius: 50%;
  object-fit: cover;
  object-position: center 35%;
}

h1 {
  margin: var(--space-xs) 0 0;
  overflow-wrap: anywhere;
  font: var(--font-title);
  letter-spacing: var(--tracking-title);
  text-wrap: balance;
}

p,
.maximum span {
  margin: 0;
  color: var(--color-primary);
  font: var(--font-label);
  text-transform: uppercase;
  letter-spacing: var(--tracking-label);
  overflow-wrap: anywhere;
}
.maximum {
  display: grid;
  text-align: center;
  gap: var(--space-xs);
  padding: var(--space-sm) var(--space-md);
  border: var(--panel-border);
  border-radius: var(--radius-panel);
  background: var(--color-shade);
}
.maximum strong {
  font: var(--font-value);
  color: var(--color-accent);
}
@media (max-width: 34rem) {
  header {
    grid-template-columns: auto minmax(0, 1fr);
    padding: var(--space-lg) var(--space-md) 3rem;
  }
  header:not(:has(.portrait)) {
    grid-template-columns: minmax(0, 1fr);
  }
  .maximum {
    grid-column: 1/-1;
    display: flex;
    justify-content: center;
    align-items: center;
    gap: var(--space-sm);
    padding: var(--space-xs);
  }
}
</style>
