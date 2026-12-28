<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import type { SpellRowViewModel } from "./spellRowViewModel";
import { visibleSpells } from "./visibleSpells";
import RefreshValue from "@/shared/RefreshValue.vue";

const props = defineProps<{ spells: SpellRowViewModel[]; visible: boolean }>();
const { t, locale } = useI18n();
const search = ref("");
const preparedOnly = ref(false);
const selected = ref<string>();
const rows = computed(() =>
  visibleSpells(props.spells, locale.value, search.value, preparedOnly.value),
);
const field = ref<HTMLInputElement>();
function reset() {
  search.value = "";
  preparedOnly.value = false;
  field.value?.focus();
}
</script>
<template>
  <section v-if="visible">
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
          type="search"
          :aria-label="t('spellSearch')"
          :placeholder="t('spellSearch')"
        />
      </label>
      <label class="prepared">
        <input v-model="preparedOnly" type="checkbox" />
        {{ t("preparedOnly") }}
      </label>
      <button type="button" :disabled="!search && !preparedOnly" @click="reset">
        {{ t("reset") }}
      </button>
    </div>
    <ul v-if="rows.length">
      <li v-for="row in rows" :key="row.key">
        <button
          type="button"
          :aria-pressed="selected === row.key"
          @click="selected = selected === row.key ? undefined : row.key"
        >
          <span class="rank"
            ><RefreshValue :value="row.rank">{{
              t("rank", { rank: row.rank })
            }}</RefreshValue></span
          >
          <span class="spell"
            ><RefreshValue :value="row.name" /><small
              ><RefreshValue :value="row.className" /> ·
              <RefreshValue :value="row.edition" /></small
          ></span>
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
            <RefreshValue :value="row.prepared">{{
              t(row.prepared ? "prepared" : "notPrepared")
            }}</RefreshValue>
          </span>
        </button>
      </li>
    </ul>
    <p v-else role="status">{{ t("noSpells") }}</p>
  </section>
</template>
<style scoped lang="scss">
section {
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
  grid-template-columns: auto minmax(0, 1fr) auto;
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
  &:focus-visible {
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
.ready {
  color: var(--color-accent);
}
@media (max-width: 38rem) {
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
