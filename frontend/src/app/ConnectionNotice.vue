<script setup lang="ts">
import { useI18n } from "vue-i18n";
const { t } = useI18n({
  useScope: "local",
  messages: {
    de: {
      unconfirmed: "Aktivität nicht bestätigt",
      status: "Die bisherige Anmeldefrist gilt weiter.",
    },
    en: {
      unconfirmed: "Activity not confirmed",
      status: "Your previous session deadline still applies.",
    },
  },
});
</script>
<template>
  <aside role="status">
    <strong>{{ t("unconfirmed") }}</strong>
    {{ t("status") }}
  </aside>
</template>
<style scoped lang="scss">
aside {
  margin: var(--space-md) auto 0;
  padding: var(--space-sm) var(--page-gutter);
  max-width: var(--page-width);
  box-sizing: border-box;
  border-block: var(--panel-border);
  background: var(--color-surface);
  text-align: center;
  font: 1rem/1.5 var(--font-ui);
  overflow-wrap: anywhere;
}
strong {
  display: block;
  color: var(--color-primary);
}
</style>
