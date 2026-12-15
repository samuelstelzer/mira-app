<script setup lang="ts">
import portrait from "@mondwacht/mira.png";
import { useI18n } from "vue-i18n";
defineProps<{ name: string; level: number }>();
const { t } = useI18n();
</script>
<template>
  <header>
    <img class="portrait" :src="portrait" :alt="t('portrait', { name })" />
    <div>
      <p>{{ t("level", { level }) }}</p>
      <h1>{{ name }}</h1>
    </div>
  </header>
</template>
<style scoped lang="scss">
header {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: clamp(1rem, 2vw, 1.6rem);
  align-items: center;
  align-content: end;
  box-sizing: border-box;
  min-height: clamp(17rem, 34vw, 25rem);
  padding: var(--space-xl) clamp(1.2rem, 3vw, 2.5rem) 4rem;
  background:
    linear-gradient(0deg, var(--color-shade) 12%, transparent 92%),
    var(--color-surface) url("@mondwacht/tal.png") center / cover;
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

p {
  margin: 0;
  color: var(--color-primary);
  font: var(--font-label);
  text-transform: uppercase;
  letter-spacing: var(--tracking-label);
  overflow-wrap: anywhere;
}
</style>
