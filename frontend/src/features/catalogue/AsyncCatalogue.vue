<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useCatalogue } from "@/features/catalogue/composables/useCatalogue";
import { useNameSearch } from "@/features/catalogue/composables/useNameSearch";
import CompendiumHeader from "./CompendiumHeader.vue";
import CategorySelector from "./CategorySelector.vue";
import CatalogueResults from "./CatalogueResults.vue";
import CategoryOverview from "./CategoryOverview.vue";
import { categoryOptions, type Kind } from "./categoryOptions";

type Choice = { id: string; top: number };
const props = defineProps<{
  category?: Kind;
  choice?: Choice;
  restore?: { category: Kind; top: number };
  search?: Choice & { input: string; category?: Kind };
  draft?: { input: string; category?: Kind; caret?: number };
  searchOnly?: boolean;
  focusField?: boolean;
}>();
const emit = defineEmits<{
  open: [category: Kind, focusField?: boolean];
  back: [focusField?: boolean];
  read: [id: string];
  match: [id: string, input: string, category?: Kind];
  edit: [input: string, category?: Kind, caret?: number];
}>();
const { t } = useI18n({
  useScope: "local",
  messages: {
    de: {
      spell: "Zauber",
      class: "Klassen",
      equipment: "Ausrüstung",
      creature: "Monster",
      overview: "Zur Übersicht",
      loading: "Einträge werden geladen …",
      failed: "Der Abruf ist fehlgeschlagen.",
      again: "Erneut versuchen",
      empty: "Noch keine Kategorien verfügbar.",
      searching: "Suche läuft …",
      results: "Suchergebnisse",
      prompt: "Namen eingeben, um die Suche zu starten.",
      failure: "Die Suche ist fehlgeschlagen.",
      categoryFailure: "Kategorien konnten nicht geladen werden.",
      lost: "Die gewählte Kategorie ist nicht mehr verfügbar.",
    },
    en: {
      spell: "Spells",
      class: "Classes",
      equipment: "Equipment",
      creature: "Monsters",
      overview: "Back to overview",
      loading: "Loading entries …",
      failed: "Could not load this selection.",
      again: "Try again",
      empty: "No categories available yet.",
      searching: "Searching …",
      results: "Results",
      prompt: "Enter a name to start searching.",
      failure: "Search failed.",
      categoryFailure: "Could not load categories.",
      lost: "The selected category is no longer available.",
    },
  },
});
const header = ref<InstanceType<typeof CompendiumHeader>>();
const heading = ref<HTMLElement>();
const prior = props.search ?? props.draft;
const active = ref(prior ? prior.category : props.category);
const selected = ref(props.search ?? props.choice);
const restored = ref(props.restore);
const lost = ref(false);
const {
  input,
  query,
  data: matches,
  error: searchError,
  isLoading: searching,
  retry: retrySearch,
} = useNameSearch(prior?.input);
const {
  data: overview,
  error: overviewError,
  isLoading: loadingCategories,
  retry: retryOverview,
} = useCatalogue(undefined, () => !props.searchOnly);
const {
  data: page,
  error: pageError,
  isLoading: loadingPage,
  retry: retryPage,
} = useCatalogue(props.category, () => !!props.category && !query.value);
const categories = computed(() =>
  !loadingCategories.value &&
  !overviewError.value &&
  overview.value?.kind === "categories"
    ? overview.value.categories
    : [],
);
const countsReady = computed(() =>
  query.value
    ? !!matches.value && !searching.value && !searchError.value
    : !!categories.value.length,
);
const options = computed(() =>
  categoryOptions(
    categories.value,
    query.value && countsReady.value ? matches.value : undefined,
    active.value,
  ).map((option) =>
    countsReady.value ? option : { id: option.id, count: undefined },
  ),
);
const entries = computed(() => {
  if (!query.value)
    return page.value?.kind === "entries" ? page.value.entries : undefined;
  return matches.value?.filter(
    (entry) => !active.value || entry.category === active.value,
  );
});
const loading = computed(() =>
  query.value ? searching.value : loadingPage.value,
);
const failed = computed(() =>
  query.value ? searchError.value : pageError.value,
);
const total = computed(() =>
  !countsReady.value
    ? undefined
    : query.value
      ? matches.value?.length
      : categories.value.length
        ? categories.value.reduce((sum, row) => sum + row.count, 0)
        : undefined,
);
const showingList = computed(() => !!query.value || !!props.category);
onMounted(() => {
  if (!selected.value && (props.draft || props.searchOnly || props.focusField))
    header.value?.focus(props.draft?.caret);
  else if (props.category && !props.search && !props.choice)
    heading.value?.focus({ preventScroll: true });
});
watch(
  input,
  () => {
    selected.value = undefined;
    restored.value = undefined;
    lost.value = false;
    emit("edit", input.value, active.value, header.value?.caret());
    if (!query.value && active.value !== props.category) {
      if (active.value) emit("open", active.value, true);
      else emit("back", true);
    }
  },
  { flush: "sync" },
);
function choose(category?: Kind) {
  if (query.value) {
    if (category !== active.value) {
      active.value = category;
      selected.value = undefined;
      emit("edit", input.value, category, header.value?.caret());
    }
  } else if (!category) emit("back");
  else if (category !== props.category) emit("open", category);
}
function expand() {
  choose();
  heading.value?.focus();
}
watch(
  categories,
  () => {
    if (
      restored.value &&
      !showingList.value &&
      !loadingCategories.value &&
      !overviewError.value &&
      overview.value?.kind === "categories" &&
      !categories.value.length
    ) {
      lost.value = true;
      header.value?.focus();
    }
  },
  { immediate: true, flush: "post" },
);
function reset() {
  if (props.category || props.searchOnly) {
    emit("edit", "");
    emit("back");
    return;
  }
  active.value = undefined;
  input.value = "";
  header.value?.focus();
  scrollTo(0, 0);
}
function open(id: string) {
  if (query.value) emit("match", id, input.value, active.value);
  else emit("read", id);
}
</script>
<template>
  <main>
    <CompendiumHeader ref="header" v-model="input" />
    <div class="body">
      <button
        v-if="showingList || searchOnly"
        type="button"
        class="back"
        @click="reset"
      >
        <span aria-hidden="true">←</span> {{ t("overview") }}
      </button>
      <template v-if="showingList">
        <div class="split">
          <CategorySelector
            :options="options"
            :active="active"
            :total="total"
            @choose="choose"
            v-slot="{ id }"
            >{{ t(id) }}</CategorySelector
          >
          <div ref="heading" tabindex="-1" class="results">
            <p role="status" v-if="loading || (!failed && !entries)">
              {{ t(query ? "searching" : "loading") }}
            </p>
            <template v-else-if="failed">
              <p role="alert">{{ t(query ? "failure" : "failed") }}</p>
              <button
                class="retry"
                type="button"
                @click="query ? retrySearch() : retryPage()"
              >
                {{ t("again") }}
              </button>
            </template>
            <CatalogueResults
              v-else-if="entries"
              :key="JSON.stringify([input, active])"
              :choice="selected"
              :title="t(active ?? 'results')"
              :search="!!query"
              :entries="entries"
              :total="query ? total : undefined"
              @open="open"
              @expand="expand"
            />
          </div>
        </div>
      </template>
      <p v-else-if="searchOnly" role="status">{{ t("prompt") }}</p>
      <p
        v-else-if="loadingCategories || (!overview && !overviewError)"
        role="status"
      >
        {{ t("loading") }}
      </p>
      <template v-else-if="!overviewError">
        <p v-if="lost" role="alert">{{ t("lost") }}</p>
        <CategoryOverview
          v-if="categories.length"
          :categories="categories"
          :restore="restored"
          @open="emit('open', $event)"
          @lost="
            lost = true;
            header?.focus();
          "
          v-slot="{ id }"
          >{{ t(id) }}</CategoryOverview
        >
        <p v-else role="status">{{ t("empty") }}</p>
      </template>
      <template v-if="overviewError && !searchOnly">
        <p role="alert">{{ t(showingList ? "categoryFailure" : "failed") }}</p>
        <button type="button" class="retry" @click="retryOverview">
          {{ t("again") }}
        </button>
      </template>
    </div>
  </main>
</template>
<style scoped lang="scss">
main {
  overflow-wrap: anywhere;
}
.body {
  max-width: 64.5rem;
  margin: auto;
  padding: var(--space-lg) var(--page-gutter) var(--space-xl);
}
.back {
  margin: 0 0 var(--space-sm);
  padding: 0 var(--space-xs);
}
.back span {
  font-size: 1.2rem;
  margin-right: var(--space-xs);
}
.split {
  display: grid;
  grid-template-columns: minmax(13rem, 16rem) minmax(0, 1fr);
  gap: var(--space-xl);
}
.results {
  &:focus-visible {
    outline: 2px solid var(--color-accent);
    outline-offset: 3px;
  }
}
p {
  font: var(--font-message);
}
[role="alert"] {
  color: var(--color-error);
}
.retry {
  border: var(--panel-border);
  padding: var(--space-sm);
}
@media (max-width: 700px) {
  .split {
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-md);
  }
  .body {
    padding-top: var(--space-md);
  }
}
</style>
