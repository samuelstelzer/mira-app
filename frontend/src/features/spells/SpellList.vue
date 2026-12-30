<script setup lang="ts">
import { computed, ref, watch, reactive } from "vue";
import { useI18n } from "vue-i18n";
import SpellPreview from "./SpellPreview.vue";
import type { SpellRowViewModel, PreviewChoice } from "./spellRowViewModel";
import { distinguishSources, visibleSpells } from "./visibleSpells";
import SpellDetail from "./SpellDetail.vue";

type Target = Pick<
  SpellRowViewModel,
  "spellId" | "classId" | "acquisitionId" | "grantKey"
>;
const props = defineProps<{
  spells: SpellRowViewModel[];
  detail?: Target & { sourceStep?: number };
}>();
const emit = defineEmits<{ open: [target: Target]; close: [] }>();
const { t, locale } = useI18n();
const choices = reactive<Record<string, PreviewChoice>>({});
const search = ref("");
const searchLanguage = ref(locale.value);
const preparedOnly = ref(false);
const selected = ref<string>();
const spells = computed(() =>
  distinguishSources(props.spells, locale.value, {
    choice: t("grantChoice"),
    acquisition: t("grantAcquisition"),
    class: t("classGrant"),
  }),
);
const active = computed(() => {
  const target = props.detail;
  return (
    target &&
    spells.value.find(
      (row) =>
        row.spellId === target.spellId &&
        row.classId === target.classId &&
        row.acquisitionId === target.acquisitionId &&
        row.grantKey === target.grantKey,
    )
  );
});
const alternatives = computed(() =>
  spells.value.filter((row) => row.spellId === active.value?.spellId),
);
const panel = ref<InstanceType<typeof SpellDetail>>();
const list = ref<HTMLElement>();
// A source can recur in history. Restore the control that left this visit.
const triggers = new Map<number, HTMLElement>();
const field = ref<HTMLInputElement>();
// The desktop list remains interactive while the detail is open.
let triggerFilters:
  | { key?: string; search: string; language: string; preparedOnly: boolean }
  | undefined;
watch(
  () => props.detail,
  (detail, previous) => {
    if (detail && detail.spellId === previous?.spellId) return;
    triggers.clear();
    if (detail) {
      triggerFilters = {
        key: active.value?.key,
        search: search.value,
        language: searchLanguage.value,
        preparedOnly: preparedOnly.value,
      };
    } else if (triggerFilters) {
      selected.value = triggerFilters.key;
      search.value = triggerFilters.search;
      searchLanguage.value = triggerFilters.language;
      preparedOnly.value = triggerFilters.preparedOnly;
      triggerFilters = undefined;
    }
  },
  { immediate: true },
);
watch(
  active,
  (row) => {
    if (row) selected.value = row.key;
  },
  { immediate: true },
);
watch(
  () => props.detail,
  (detail, previous) => {
    if (detail) {
      if (previous?.spellId !== detail.spellId) return;
      const trigger =
        detail.sourceStep === undefined
          ? undefined
          : triggers.get(detail.sourceStep);
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
      else if (list.value?.contains(document.activeElement))
        panel.value?.focus();
      return;
    }
    const trigger = list.value?.querySelector<HTMLButtonElement>(
      'button[aria-pressed="true"]',
    );
    (trigger ?? field.value)?.focus({ preventScroll: true });
  },
  { flush: "post" },
);
function open(
  { spellId, classId, acquisitionId, grantKey, key }: Target & { key: string },
  event?: Event,
) {
  if (active.value?.key === key) return;
  const step = props.detail?.sourceStep;
  if (step !== undefined) {
    // Following another link replaces this visit's forward history.
    for (const key of triggers.keys()) if (key >= step) triggers.delete(key);
    const trigger = event?.currentTarget ?? document.activeElement;
    if (trigger instanceof HTMLElement) triggers.set(step, trigger);
  }
  emit("open", {
    spellId,
    ...(acquisitionId ? { acquisitionId } : { classId }),
    grantKey,
  });
}
const rows = computed(() =>
  visibleSpells(
    spells.value,
    locale.value,
    search.value,
    preparedOnly.value,
    searchLanguage.value,
  ),
);
function reset() {
  search.value = "";
  preparedOnly.value = false;
  field.value?.focus();
}
</script>
<template>
  <div :class="{ reading: detail }">
    <section ref="list">
      <h1>{{ t("spells") }}</h1>
      <div class="filters">
        <label class="search">
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            aria-hidden="true"
          >
            <circle cx="10" cy="10" r="7" />
            <path d="m15 15 6 6" />
          </svg>
          <input
            ref="field"
            v-model="search"
            @input="searchLanguage = locale"
            type="search"
            :aria-label="t('spellSearch')"
            :placeholder="t('spellSearch')"
          />
        </label>
        <label class="prepared">
          <input v-model="preparedOnly" type="checkbox" />
          {{ t("preparedOnly") }}
        </label>
        <button
          type="button"
          :disabled="!search && !preparedOnly"
          @click="reset"
        >
          {{ t("reset") }}
        </button>
      </div>
      <ul v-if="rows.length">
        <li v-for="row in rows" :key="row.key">
          <button
            type="button"
            :aria-pressed="selected === row.key"
            @click="open(row, $event)"
          >
            <span class="rank">{{
              row.rank === undefined
                ? t("unknownRank")
                : t("rank", { rank: row.rank })
            }}</span>
            <span class="spell"
              >{{ row.name
              }}<small>{{ row.sourceName }} · {{ row.edition }}</small></span
            >
            <span class="state" :class="{ ready: row.prepared }">
              <svg
                width="18"
                height="18"
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                stroke-width="1.6"
                aria-hidden="true"
              >
                <circle cx="10" cy="10" r="8" />
                <path v-if="row.prepared" d="m6 10 3 3 5-6" />
              </svg>
              {{
                t(
                  row.acquisitionId
                    ? "alwaysPrepared"
                    : row.prepared
                      ? "prepared"
                      : "notPrepared",
                )
              }}
              <template v-if="row.favorite"> · {{ t("favorite") }}</template>
            </span>
          </button>
          <SpellPreview
            v-if="row.casting?.preview"
            v-model="choices[row.key]"
            :preview="row.casting.preview"
            :source="row.sourceName"
            :name="row.name"
          />
        </li>
      </ul>
      <p v-else role="status">{{ t("noSpells") }}</p>
    </section>
    <SpellDetail
      ref="panel"
      v-if="detail"
      :key="active?.spellId"
      :spell="active"
      :alternatives="alternatives"
      :choice="active ? choices[active.key] : undefined"
      @choose="active && (choices[active.key] = $event)"
      @switch="open"
      @close="emit('close')"
    />
  </div>
</template>
<style scoped lang="scss">
.reading {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-lg);
  align-items: start;
  section {
    display: none;
  }
  @media (min-width: 55rem) {
    grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
    section {
      display: block;
    }
  }
}
section {
  container-type: inline-size;
  min-width: 0;
  overflow-wrap: anywhere;
}
h1 {
  display: flex;
  align-items: center;
  gap: var(--space-lg);
  margin: 0 0 var(--space-lg);
  font: var(--font-title);
  color: var(--color-primary);
}
h1::after {
  content: "";
  flex: 1;
  border-top: var(--panel-border);
}
.filters,
.search,
.prepared,
.state {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  font: var(--font-control);
}
.filters {
  flex-wrap: wrap;
  gap: var(--space-xs) var(--space-md);
  margin-bottom: var(--space-md);
  justify-content: space-between;
}
.search {
  position: relative;
  flex: 1 1 16rem;
  min-width: 0;
  svg {
    position: absolute;
    left: var(--space-md);
    color: var(--color-primary);
  }
  input {
    min-height: var(--control-height);
    width: 100%;
    min-width: 0;
    padding: 0 var(--space-sm) 0 2.85rem;
    background: var(--color-shade);
    border: var(--panel-border);
    border-radius: var(--radius-control);
    color: var(--color-text);
    font: 1rem var(--font-ui);
    &::placeholder {
      color: inherit;
      opacity: 0.8;
    }
  }
}
.prepared {
  cursor: pointer;
  min-height: var(--control-height);
  input {
    margin: 0;
    width: 1.15rem;
    height: 1.15rem;
    accent-color: var(--color-accent);
  }
}
ul,
p {
  background: var(--panel-background);
  border: var(--panel-border);
  border-radius: var(--radius-panel);
  box-shadow: var(--shadow-panel);
  padding: var(--space-xs);
  margin: 0;
  list-style: none;
}
p {
  text-align: center;
  padding: var(--space-xl);
  font: var(--font-message);
}
li + li {
  border-top: var(--panel-border);
}
li button {
  display: grid;
  grid-template-columns: 6.5rem minmax(0, 1fr) auto;
  align-items: center;
  gap: var(--space-lg);
  width: 100%;
  text-align: left;
  padding: var(--space-lg);
  color: var(--color-text);
  overflow-wrap: anywhere;
  &[aria-pressed="true"] {
    box-shadow: inset 4px 0 var(--color-accent);
    background: var(--color-shade);
  }
  &:focus {
    outline: var(--focus-ring);
    outline-offset: -2px;
  }
}
.rank {
  font: var(--font-label);
  text-transform: uppercase;
  letter-spacing: var(--tracking-label);
  color: var(--color-primary);
}
.spell {
  font: 400 1.5rem/1.2 var(--font-body);
}
small {
  display: block;
  font: var(--font-control);
  margin-top: var(--space-xs);
  color: var(--color-primary);
}
.state {
  flex-wrap: wrap;
}
.ready {
  color: var(--color-accent);
}
@container (max-width: 34rem) {
  .search {
    flex-basis: 100%;
  }
  li button {
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-sm);
    padding: var(--space-md);
  }
}
</style>
