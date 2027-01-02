<script setup lang="ts">
import { onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import CatalogueList from "./CatalogueList.vue";
import type { Entry } from "./displayEntries";
const props = defineProps<{
  entries: Entry[];
  title: string;
  search: boolean;
  choice?: { id: string; top: number };
  total?: number;
}>();
const emit = defineEmits<{ open: [id: string]; expand: [] }>();
const { t } = useI18n({
  useScope: "local",
  messages: {
    de: {
      lost: "Die gewählte Regel ist nicht mehr verfügbar.",
      lostMatch: "Der gewählte Treffer ist nicht mehr verfügbar.",
      count: "{count} Treffer",
      entries: "{count} Eintrag | {count} Einträge",
      empty: "Keine Treffer in dieser Auswahl.",
      none: "In dieser Kategorie sind keine Einträge verfügbar.",
      all: "Alle Kategorien ({count})",
    },
    en: {
      lost: "The selected rule is no longer available.",
      lostMatch: "The selected match is no longer available.",
      count: "{count} match | {count} matches",
      entries: "{count} entry | {count} entries",
      empty: "No matches in this selection.",
      none: "No entries available in this category.",
      all: "All categories ({count})",
    },
  },
});
const list = ref<HTMLElement>();
const lost = ref(false);
onMounted(() => {
  if (!props.choice) return;
  const selected = list.value?.querySelector<HTMLButtonElement>(
    "button[aria-pressed=true]",
  );
  if (!selected) {
    lost.value = true;
    list.value?.focus();
    return;
  }
  scrollTo(0, props.choice.top);
  selected.focus({ preventScroll: true });
  const bounds = selected.getBoundingClientRect();
  if (bounds.bottom <= 0 || bounds.top >= innerHeight)
    selected.scrollIntoView({ block: "center" });
});
</script>
<template>
  <section role="region" ref="list" :aria-label="title" tabindex="-1">
    <div class="line">
      <h2>{{ title }}</h2>
      <span role="status" aria-atomic="true">{{
        entries.length
          ? t(search ? "count" : "entries", entries.length)
          : t(search ? "empty" : "none")
      }}</span>
    </div>
    <p v-if="lost" role="alert">{{ t(search ? "lostMatch" : "lost") }}</p>
    <CatalogueList
      v-if="entries.length"
      :entries="entries"
      :restore-id="choice?.id"
      @open="emit('open', $event)"
    />
    <button
      v-if="total !== undefined && total > entries.length"
      type="button"
      class="expand"
      @click="emit('expand')"
    >
      {{ t("all", { count: total }) }}
    </button>
  </section>
</template>
<style scoped lang="scss">
.line {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: var(--space-xs);
  margin-bottom: var(--space-md);
}
h2 {
  font: var(--font-entry);
  font-size: 1.5rem;
  margin: 0;
}
[role="status"] {
  font: var(--font-small);
}
[role="alert"] {
  color: var(--color-error);
  font: var(--font-message);
}
.expand {
  margin-top: var(--space-sm);
  text-decoration: underline;
  text-underline-offset: 4px;
}
</style>
