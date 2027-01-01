<script setup lang="ts">
import { onMounted, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useNameSearch } from "@/features/catalogue/composables/useNameSearch";
import CatalogueList from "./CatalogueList.vue";

const props = defineProps<{
  restore?: { id: string; input: string; top: number };
}>();
const emit = defineEmits<{ open: [id: string, input: string] }>();
const pending = ref(props.restore);
const lost = ref(false);
const results = ref<HTMLElement>();
const { input, query, data, error, isLoading, retry } = useNameSearch(
  props.restore?.input,
);
const { t } = useI18n({
  useScope: "local",
  messages: {
    de: {
      lost: "Der gewählte Treffer ist nicht mehr verfügbar.",
      title: "Namenssuche",
      scope: "Auswahl aus Beispielpublikationen",
      label: "Deutscher oder englischer Name",
      placeholder: "Segnen oder Bless",
      clear: "Eingabe löschen",
      prompt: "Namen eingeben, um die Suche zu starten.",
      loading: "Suche läuft …",
      empty: "Keine Treffer in dieser Auswahl.",
      count: "{count} Treffer",
      failed: "Die Suche ist fehlgeschlagen.",
      again: "Erneut versuchen",
    },
    en: {
      lost: "The selected match is no longer available.",
      title: "Name search",
      scope: "Selection from sample publications",
      label: "German or English name",
      placeholder: "Bless or Segnen",
      clear: "Clear search",
      prompt: "Enter a name to start searching.",
      loading: "Searching …",
      empty: "No matches in this selection.",
      count: "{count} match | {count} matches",
      failed: "Search failed.",
      again: "Try again",
    },
  },
});
const field = ref<HTMLInputElement>();
onMounted(() => field.value?.focus({ preventScroll: true }));
watch(input, () => {
  pending.value = undefined;
  lost.value = false;
});
watch(
  [data, isLoading],
  () => {
    const restore = pending.value;
    if (!restore || isLoading.value || error.value || !data.value) return;
    pending.value = undefined;
    const choice = results.value?.querySelector<HTMLButtonElement>(
      "button[aria-pressed=true]",
    );
    if (choice) {
      scrollTo(0, restore.top);
      choice.focus({ preventScroll: true });
      const bounds = choice.getBoundingClientRect();
      if (bounds.bottom <= 0 || bounds.top >= innerHeight)
        choice.scrollIntoView({ block: "center" });
    } else {
      lost.value = true;
      results.value?.focus();
    }
  },
  { flush: "post" },
);
function clear() {
  input.value = "";
  field.value?.focus();
}
</script>
<template>
  <main>
    <h1>{{ t("title") }}</h1>
    <p class="scope">{{ t("scope") }}</p>
    <label for="name-search">{{ t("label") }}</label>
    <div class="field">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="10" cy="10" r="7" />
        <path d="M15 15L21 21" />
      </svg>
      <input
        id="name-search"
        ref="field"
        v-model="input"
        type="search"
        autocomplete="off"
        spellcheck="false"
        :placeholder="t('placeholder')"
        @keydown.esc.prevent="clear"
      />
      <button
        v-if="input"
        type="button"
        :aria-label="t('clear')"
        @click="clear"
      >
        ×
      </button>
    </div>
    <p role="status" aria-atomic="true">
      <template v-if="!query">{{ t("prompt") }}</template>
      <template v-else-if="isLoading">{{ t("loading") }}</template>
      <template v-else-if="!error && data">{{
        data.length ? t("count", data.length) : t("empty")
      }}</template>
    </p>
    <template v-if="query && !isLoading">
      <template v-if="error">
        <p role="alert">{{ t("failed") }}</p>
        <button type="button" class="retry" @click="retry">
          {{ t("again") }}
        </button>
      </template>
      <div v-else-if="data" ref="results" tabindex="-1">
        <p v-if="lost" role="alert">{{ t("lost") }}</p>
        <CatalogueList
          v-if="data.length"
          :entries="data"
          :restore-id="pending?.id"
          @open="emit('open', $event, input)"
        />
      </div>
    </template>
  </main>
</template>
<style scoped lang="scss">
main {
  max-width: 42rem;
  margin: auto;
  padding: clamp(1rem, 5vw, 4rem) var(--page-gutter);
  overflow-wrap: anywhere;
}
h1 {
  font: var(--font-reading-title);
  letter-spacing: var(--tracking-title);
  margin: 0;
}
.scope {
  color: var(--color-accent);
  margin: var(--space-sm) 0 var(--space-xl);
}
label,
.scope,
[role="status"] {
  font: var(--font-control);
}
[role="status"] {
  margin: var(--space-md) 0;
}
.field,
.retry {
  background: var(--panel-background);
  border: var(--panel-border);
  border-radius: var(--radius-control);
  box-shadow: var(--shadow-panel);
  padding: 0 var(--space-md);
}
.field {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  padding-right: var(--space-xs);
  margin-top: var(--space-sm);
  &:focus-within {
    outline: var(--focus-ring);
    outline-offset: 3px;
  }
  button {
    min-width: var(--control-height);
    font-size: 1.75rem;
    &:focus-visible {
      outline-offset: -3px;
    }
  }
}
svg {
  width: 1.25rem;
  flex: none;
  stroke: var(--color-primary);
  stroke-width: 2;
  fill: none;
  stroke-linecap: round;
}
input {
  flex: 1;
  min-width: 0;
  min-height: 3.5rem;
  font: var(--font-control);
  font-size: 1rem;
  border: none;
  outline: none;
  color: var(--color-text);
  background: transparent;
  &::placeholder {
    color: var(--color-text);
    opacity: 0.72;
  }
  &::-webkit-search-cancel-button {
    display: none;
  }
}
[role="alert"] {
  color: var(--color-error);
  font: var(--font-message);
}
</style>
