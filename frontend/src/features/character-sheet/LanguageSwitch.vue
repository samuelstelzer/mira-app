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
  padding: var(--space-xs) var(--space-sm);
}
</style>
