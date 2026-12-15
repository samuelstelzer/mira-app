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
  padding: 2rem clamp(1.2rem, 3vw, 2.5rem) 4rem;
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
  margin: 0.4rem 0 0;
  overflow-wrap: anywhere;
  font-size: clamp(1.75rem, 4vw, 3.4rem);
  letter-spacing: -0.03em;
  line-height: 1.1;
  text-wrap: balance;
  font-weight: normal;
}

p {
  margin: 0;
  color: var(--color-primary);
  font: 600 0.8rem / 1.4 var(--font-ui);
  text-transform: uppercase;
  letter-spacing: 0.12em;
  overflow-wrap: anywhere;
}
</style>
