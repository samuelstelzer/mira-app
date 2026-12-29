<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { displayEntries, type Entry } from "./displayEntries";
const props = defineProps<{
  entries: Entry[];
}>();
const { locale, t } = useI18n({
  useScope: "local",
  messages: {
    de: { spell: "Zauber", class: "Klasse", en: "Englisch", de: "Deutsch" },
    en: { spell: "Spell", class: "Class", en: "English", de: "German" },
  },
});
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
        <span class="entry">
          <span v-if="row.category" class="kind">{{ t(row.category) }}</span>
          <span :lang="row.language">{{ row.name }}</span>
          <small v-if="locale !== row.language">{{
            row.language.toUpperCase()
          }}</small>
          <span v-if="row.reason" class="reason"
            >{{ t(row.reason.language) }} ·
            <span :lang="row.reason.language">{{ row.reason.name }}</span></span
          >
        </span>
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
.entry {
  min-width: 0;
}
.kind,
.reason {
  display: block;
  font: var(--font-control);
}
.kind {
  font: var(--font-label);
  color: var(--color-accent);
}
.reason {
  color: var(--color-primary);
}
[aria-pressed="true"] .kind,
[aria-pressed="true"] .reason {
  color: inherit;
}
small {
  margin-left: var(--space-sm);
  font: var(--font-label);
  border: 1px solid currentColor;
  padding: 0.1rem 0.3rem;
  border-radius: 0.3rem;
}
[aria-hidden] {
  margin-left: auto;
}
</style>
