<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { usePublishedRule } from "@/features/catalogue/composables/usePublishedRule";
import PublishedRuleDetail from "./PublishedRuleDetail.vue";

const props = defineProps<{ id: string; fromSearch?: boolean }>();
defineEmits<{ back: [] }>();
const { data, error, failure, isLoading, retry } = usePublishedRule(props.id);

const back = ref<HTMLButtonElement>();
const offline = ref(!navigator.onLine);
function connection() {
  offline.value = !navigator.onLine;
}
onMounted(() => {
  back.value?.focus({ preventScroll: true });
  addEventListener("offline", connection);
  addEventListener("online", connection);
});
onUnmounted(() => {
  removeEventListener("offline", connection);
  removeEventListener("online", connection);
});
const { t } = useI18n({
  useScope: "local",
  messages: {
    de: {
      back: "Zurück zu den Treffern",
      start: "Zur Namenssuche",
      loading: "Regel wird geladen …",
      network: "Die Regel konnte nicht geladen werden.",
      contract: "Die Antwort passt nicht zur gewählten Regel.",
      integrity: "Ein erforderlicher Regelverweis ist ungültig.",
      unavailable: "Diese Regel ist nicht verfügbar.",
      retry: "Erneut versuchen",
      offline: "Verbindung unterbrochen. Die geladene Regel bleibt lesbar.",
    },
    en: {
      back: "Back to results",
      start: "Go to name search",
      loading: "Loading rule …",
      network: "Could not load this rule.",
      contract: "The response does not match the selected rule.",
      integrity: "A required rule reference is invalid.",
      unavailable: "This rule is unavailable.",
      retry: "Try again",
      offline: "Connection lost. You can still read the loaded rule.",
    },
  },
});
</script>
<template>
  <main>
    <button ref="back" class="back" type="button" @click="$emit('back')">
      <span aria-hidden="true">←</span> {{ t(fromSearch ? "back" : "start") }}
    </button>
    <p v-if="isLoading" role="status">{{ t("loading") }}</p>
    <template v-else-if="error">
      <p role="alert">{{ t(failure) }}</p>
      <button v-if="failure !== 'unavailable'" type="button" @click="retry">
        {{ t("retry") }}
      </button>
    </template>
    <template v-else-if="data">
      <p v-if="offline" role="status">{{ t("offline") }}</p>
      <PublishedRuleDetail :rule="data" />
    </template>
  </main>
</template>
<style scoped lang="scss">
main {
  max-width: 42rem;
  margin: auto;
  padding: var(--space-md) var(--page-gutter) var(--space-xl);
  overflow-wrap: anywhere;
  font: var(--font-message);
}
.back {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  margin-bottom: var(--space-sm);
  padding: 0;
}
.back span {
  font-size: 1.4rem;
}
[role="alert"] {
  color: var(--color-error);
}
[role="status"] {
  color: var(--color-warning);
}
</style>
