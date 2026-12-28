<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { displayEntries } from "./displayEntries";
const props = defineProps<{
  entries: { id: string; de: string | null; en: string | null }[];
}>();
const { locale } = useI18n();
const rows = computed(() => displayEntries(props.entries, locale.value));
const selected = ref<string>();
</script>
<template>
  <ul>
    <li v-for="row in rows" :key="row.id">
      <button
        type="button"
        :aria-pressed="selected === row.id"
        @click="selected = selected === row.id ? undefined : row.id"
      >
        <span :lang="row.language">{{ row.name }}</span>
        <small v-if="locale !== row.language">{{
          row.language.toUpperCase()
        }}</small>
        <span v-if="selected === row.id" aria-hidden="true">✓</span>
      </button>
    </li>
  </ul>
</template>
<style scoped lang="scss">
ul {
  list-style: none;
  margin: 0;
  padding: var(--space-xs);
  background: var(--panel-background);
  border: var(--panel-border);
  border-radius: var(--radius-panel);
  box-shadow: var(--shadow-panel);
}
li + li {
  border-top: var(--panel-border);
}
li button {
  display: flex;
  gap: var(--space-sm);
  align-items: center;
  overflow-wrap: anywhere;
  text-align: start;
  padding: var(--space-sm) var(--space-md);
  width: 100%;
  min-height: 3.5rem;
  font: var(--font-message);
  color: var(--color-text);
  &[aria-pressed="true"] {
    background: var(--color-primary);
    color: var(--color-background);
  }
  &:focus-visible {
    outline-offset: 0;
  }
}
small {
  font: var(--font-label);
  border: 1px solid currentColor;
  padding: 0.1rem 0.3rem;
  border-radius: 0.3rem;
}
[aria-hidden] {
  margin-left: auto;
}
</style>
