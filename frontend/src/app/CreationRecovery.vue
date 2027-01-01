<script setup lang="ts">
import { useI18n } from "vue-i18n";

defineProps<{ checking: boolean; review?: boolean }>();
defineEmits<{ retry: [] }>();
const { t } = useI18n({
  useScope: "local",
  messages: {
    de: {
      checking: "Mira prüft die erste Speicherung …",
      pending: "Mira prüft deinen Auftrag automatisch erneut.",
      retry: "Speicherung erneut prüfen",
      rejected:
        "Die erste Speicherung wurde abgelehnt. Deine Eingabe ist noch in diesem Tab verfügbar.",
      review: "Eingabe prüfen",
    },
    en: {
      checking: "Checking the first save…",
      pending: "Mira will check your request again automatically.",
      retry: "Check save again",
      rejected:
        "The first save was rejected. Your input is still available in this tab.",
      review: "Review input",
    },
  },
});
</script>

<template>
  <aside data-session-entry>
    <p role="status">
      {{ t(review ? "rejected" : checking ? "checking" : "pending") }}
    </p>
    <button type="button" :disabled="checking" @click="$emit('retry')">
      {{ t(review ? "review" : "retry") }}
    </button>
  </aside>
</template>

<style scoped lang="scss">
aside {
  margin: var(--space-md) auto 0;
  padding: var(--space-md);
  width: min(42rem, calc(100% - 2 * var(--page-gutter)));
  box-sizing: border-box;
  background: var(--panel-background);
  border: var(--panel-border);
  border-radius: var(--radius-panel);
  text-align: center;
  font: 1rem/1.5 var(--font-ui);
  overflow-wrap: anywhere;
}
p {
  margin: 0 0 var(--space-sm);
}
button {
  color: var(--color-primary);
  padding: var(--space-sm) var(--space-md);
  border: 1px solid currentColor;
}
</style>
