<script setup lang="ts">
import { useI18n } from "vue-i18n";

const { locale } = useI18n();
</script>

<template>
  <button
    type="button"
    :lang="locale === 'de' ? 'en' : 'de'"
    @click="locale = locale === 'de' ? 'en' : 'de'"
  >
    {{ locale === "de" ? "English" : "Deutsch" }}
  </button>
</template>

<style scoped lang="scss">
button {
  min-height: var(--control-height);
  padding: 0.4rem 0.6rem;
  font: 600 0.875rem var(--font-ui);
  color: var(--color-primary);
  background: transparent;
  border: none;
  border-radius: 0.5rem;
  cursor: pointer;
}
</style>
