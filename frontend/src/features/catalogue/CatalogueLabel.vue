<script setup lang="ts">
import { useI18n } from "vue-i18n";
import type { Choice } from "./groupEntries";
defineProps<{
  entry?: Choice;
  reason?: Choice["reason"];
  selected?: boolean;
}>();
const { locale, t } = useI18n({
  useScope: "local",
  messages: {
    de: {
      alternative: "Alternativname",
      historical: "Früherer Name",
      spell: "Zauber",
      class: "Klasse",
      en: "Englisch",
      de: "Deutsch",
    },
    en: {
      alternative: "Alternative name",
      historical: "Former name",
      spell: "Spell",
      class: "Class",
      en: "English",
      de: "German",
    },
  },
});
</script>
<template>
  <span :class="{ selected }">
    <template v-if="entry">
      <span v-if="entry.category" class="kind">{{ t(entry.category) }}</span>
      <span :lang="entry.language">{{ entry.name }}</span>
      <small v-if="locale !== entry.language">{{
        entry.language.toUpperCase()
      }}</small>
    </template>
    <span v-if="reason" class="reason">
      <span v-if="reason.kind" class="record"
        >{{ t(reason.kind) }} · {{ t(reason.language) }}</span
      >
      <span v-else>{{ t(reason.language) + " · " }}</span>
      <span :lang="reason.language">{{ reason.name }}</span>
    </span>
  </span>
</template>
<style scoped lang="scss">
.kind,
.record,
.reason {
  display: block;
  font: var(--font-control);
}
.kind {
  font: var(--font-label);
  color: var(--color-accent);
}
.record {
  margin-top: var(--space-xs);
  color: var(--color-accent);
}
.reason {
  color: var(--color-primary);
}
.selected .kind,
.selected .record,
.selected .reason {
  color: inherit;
}
small {
  margin-left: var(--space-sm);
  font: var(--font-label);
  border: 1px solid currentColor;
  padding: 0.1rem 0.3rem;
  border-radius: 0.3rem;
}
</style>
