<script setup lang="ts">
import { onMounted, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useCatalogue } from "@/features/catalogue/composables/useCatalogue";
import CatalogueList from "./CatalogueList.vue";

type Kind = "spell" | "class" | "equipment" | "creature";
const props = defineProps<{
  category?: Kind;
  choice?: { id: string; top: number };
  restore?: { category: Kind; top: number };
}>();
const emit = defineEmits<{
  open: [category: Kind];
  read: [id: string];
  back: [];
}>();
const { data, error, isLoading, retry } = useCatalogue(props.category);
const { t } = useI18n({
  useScope: "local",
  messages: {
    de: {
      lost: "Die gewählte Regel ist nicht mehr verfügbar.",
      overview: "Nachschlagewerk",
      spell: "Zauber",
      class: "Klassen",
      equipment: "Ausrüstung",
      creature: "Monster",
      scope: "Verfügbare Auswahl aus Beispielpublikationen",
      back: "Alle Kategorien",
      loading: "Einträge werden geladen …",
      failed: "Der Abruf ist fehlgeschlagen.",
      again: "Erneut versuchen",
      empty: "Noch keine Kategorien verfügbar.",
      none: "In dieser Kategorie sind keine Einträge verfügbar.",
    },
    en: {
      lost: "The selected rule is no longer available.",
      overview: "Compendium",
      spell: "Spells",
      class: "Classes",
      equipment: "Equipment",
      creature: "Monsters",
      scope: "Available selection from sample publications",
      back: "All categories",
      loading: "Loading entries …",
      failed: "Could not load this selection.",
      again: "Try again",
      empty: "No categories available yet.",
      none: "No entries available in this category.",
    },
  },
});
const list = ref<HTMLElement>();
const lost = ref(false);
const heading = ref<HTMLElement>();
const choices = ref<HTMLButtonElement[]>([]);
onMounted(() => heading.value?.focus({ preventScroll: true }));
watch(
  [data, isLoading],
  () => {
    if (isLoading.value || error.value) return;
    if (props.choice && data.value?.kind === "entries") {
      const selected = list.value?.querySelector<HTMLButtonElement>(
        "button[aria-pressed=true]",
      );
      if (!selected) {
        lost.value = true;
        list.value?.focus({ preventScroll: true });
        return;
      }
      scrollTo(0, props.choice.top);
      selected.focus({ preventScroll: true });
      const bounds = selected.getBoundingClientRect();
      if (bounds.bottom <= 0 || bounds.top >= innerHeight)
        selected.scrollIntoView({ block: "center" });
      return;
    }
    const restore = props.restore;
    if (!restore || data.value?.kind !== "categories") return;
    const target = choices.value.find(
      (button) => button.value === restore.category,
    );
    if (target) {
      scrollTo(0, restore.top);
      target.focus({ preventScroll: true });
    }
  },
  { flush: "post" },
);
</script>
<template>
  <main>
    <button v-if="category" type="button" class="back" @click="emit('back')">
      <span aria-hidden="true">←</span> {{ t("back") }}
    </button>
    <h1 ref="heading" tabindex="-1">{{ t(category ?? "overview") }}</h1>
    <p class="scope">{{ t("scope") }}</p>
    <p v-if="isLoading || (!data && !error)" role="status">
      {{ t("loading") }}
    </p>
    <template v-else-if="error">
      <p role="alert">{{ t("failed") }}</p>
      <button type="button" class="retry" @click="retry">
        {{ t("again") }}
      </button>
    </template>
    <template v-else-if="data?.kind === 'categories'">
      <p v-if="!data.categories.length" role="status">{{ t("empty") }}</p>
      <ul v-else class="categories">
        <li v-for="item in data.categories" :key="item.id">
          <button
            ref="choices"
            type="button"
            :value="item.id"
            class="category"
            @click="emit('open', item.id)"
          >
            {{ t(item.id) }} <span class="count">{{ item.count }}</span><span
              aria-hidden="true"
              >›</span
            >
          </button>
        </li>
      </ul>
    </template>
    <div
      v-else-if="data?.kind === 'entries'"
      ref="list"
      role="region"
      :aria-label="t(category ?? 'overview')"
      tabindex="-1"
    >
      <p v-if="lost" role="alert">{{ t("lost") }}</p>
      <CatalogueList
        v-if="data.entries.length"
        :entries="data.entries"
        :restore-id="choice?.id"
        @open="emit('read', $event)"
      />
      <p v-else role="status">{{ t("none") }}</p>
    </div>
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
  outline: none;
}
.scope {
  font: var(--font-control);
  color: var(--color-accent);
  margin: var(--space-sm) 0 var(--space-xl);
}
.back {
  margin: 0 0 var(--space-md);
  padding: 0 var(--space-sm);
}
.back span {
  font-size: 1.2rem;
  margin-right: var(--space-xs);
}
p {
  font: var(--font-message);
}
[role="alert"] {
  color: var(--color-error);
}
.categories {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: var(--space-md);
}
.category,
.retry {
  background: var(--panel-background);
  border: var(--panel-border);
  padding: var(--space-md);
  box-shadow: var(--shadow-panel);
  &:hover {
    border-color: var(--color-primary);
  }
}
.category {
  display: flex;
  align-items: center;
  width: 100%;
  gap: var(--space-md);
  font: var(--font-entry);
  border-radius: var(--radius-panel);
  padding: var(--space-lg);
}
.count {
  margin-left: auto;
  color: var(--color-text);
  font: var(--font-control);
}
</style>
