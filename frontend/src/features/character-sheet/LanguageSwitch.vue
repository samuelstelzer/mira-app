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

<style scoped>
button {
  min-height: 44px;
  padding: 0.4rem 0.6rem;
  font:
    600 0.875rem "Segoe UI",
    sans-serif;
  color: var(--gold);
  background: transparent;
  border: none;
  border-radius: 0.5rem;
  cursor: pointer;
}

button:focus-visible {
  outline: 3px solid currentColor;
  outline-offset: 4px;
}
</style>
