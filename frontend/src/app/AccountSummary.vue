<script setup lang="ts">
import { useI18n } from "vue-i18n";
const { t } = useI18n({
  useScope: "local",
  messages: {
    de: {
      empty: "Noch keine Figur",
      emptyBody:
        "Dein Konto ist bereit. Sobald du eine Figur hast, öffnet sich hier ihr Bogen.",
    },
    en: {
      empty: "No characters yet",
      emptyBody:
        "Your account is ready. Once you have a character, the sheet will open here.",
    },
  },
});
</script>
<template>
  <h1>{{ t("empty") }}</h1>
  <p role="status">{{ t("emptyBody") }}</p>
</template>
<style scoped lang="scss">
h1 {
  font: var(--font-title);
  margin: var(--space-lg) 0;
}
p {
  margin: 0;
  font: 1rem/1.5 var(--font-ui);
}
</style>
