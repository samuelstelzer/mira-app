<script setup lang="ts">
import { useI18n } from "vue-i18n";
const { t } = useI18n({
  useScope: "local",
  messages: {
    de: {
      offline: "Verbindung unterbrochen",
      status:
        "Du siehst den zuletzt geladenen Bogen. Keine Änderungen ausstehend.",
    },
    en: {
      offline: "Connection interrupted",
      status: "You’re viewing the last loaded sheet. No changes pending.",
    },
  },
});
</script>
<template>
  <aside role="status">
    <strong>{{ t("offline") }}</strong>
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
