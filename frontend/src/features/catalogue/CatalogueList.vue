<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import type { Entry } from "./displayEntries";
import CatalogueLabel from "./CatalogueLabel.vue";
import { groupEntries } from "./groupEntries";
const props = defineProps<{
  entries: Entry[];
  restoreId?: string;
}>();
const { locale } = useI18n();
const groups = computed(() => groupEntries(props.entries, locale.value));
const emit = defineEmits<{ open: [id: string] }>();
const selected = ref(props.restoreId);
function choose(id: string) {
  selected.value = id;
  emit("open", id);
}
</script>
<template>
  <ul>
    <li
      v-for="(group, index) in groups"
      :key="group.key"
      :class="{ related: group.choices.length > 1 }"
    >
      <div v-if="group.shared" :id="'shared-name-' + index" class="heading">
        <CatalogueLabel :entry="group.shared" :reason="group.sharedReason" />
      </div>
      <div class="choices" :class="{ editions: group.shared }">
        <button
          v-for="(row, option) in group.choices"
          :key="row.id"
          :value="row.id"
          :id="group.shared ? 'choice-' + index + '-' + option : undefined"
          :aria-labelledby="
            group.shared
              ? 'shared-name-' + index + ' choice-' + index + '-' + option
              : undefined
          "
          type="button"
          :aria-pressed="selected === row.id"
          @click="choose(row.id)"
        >
          <span class="entry">
            <CatalogueLabel
              v-if="!group.shared || (row.reason && !group.sharedReason)"
              :entry="group.shared ? undefined : row"
              :reason="row.reason"
            />
            <span v-if="row.edition" class="edition"
              >{{ row.edition
              }}<template v-if="row.source">
                · <span lang="en">{{ row.source }}</span></template
              ></span
            >
          </span>
          <span v-if="selected === row.id" aria-hidden="true">✓</span>
        </button>
      </div>
    </li>
  </ul>
</template>
<style scoped lang="scss">
ul {
  list-style: none;
  margin: 0;
  padding: 0;
  overflow: hidden;
  background: var(--panel-background);
  border: var(--panel-border);
  border-radius: var(--radius-panel);
  box-shadow: var(--shadow-panel);
}
li + li {
  border-top: var(--panel-border);
}
li:not(.related) {
  button {
    border-radius: 0;
  }
  &:first-child button {
    border-start-start-radius: var(--radius-panel);
    border-start-end-radius: var(--radius-panel);
  }
  &:last-child button {
    border-end-start-radius: var(--radius-panel);
    border-end-end-radius: var(--radius-panel);
  }
}
.related {
  padding: var(--space-sm) var(--space-md);
  .choices {
    display: grid;
    gap: var(--space-sm);
  }
  button {
    border: var(--panel-border);
    border-radius: var(--radius-control);
    padding: var(--space-sm);
  }
}
.heading {
  font: var(--font-entry);
  margin-bottom: var(--space-sm);
}
.editions {
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 12rem), 1fr));
}
.edition {
  display: block;
  font: var(--font-control);
}
.choices:not(.editions) .edition {
  margin-top: var(--space-xs);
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
  font: var(--font-entry);
  color: var(--color-text);
  &[aria-pressed="false"]:hover {
    background: color-mix(
      in srgb,
      var(--color-accent) 9%,
      var(--color-surface)
    );
  }
  &[aria-pressed="true"] {
    // Keep small accent labels above 4.5:1 on the light surface.
    background: color-mix(
      in srgb,
      var(--color-primary) 12%,
      var(--color-surface)
    );
    &:not(:focus-visible) {
      box-shadow: inset 2px 0 var(--color-primary);
    }
  }
  &:focus-visible {
    outline-width: 2px;
    outline-offset: -2px;
  }
}
.entry {
  min-width: 0;
}
[aria-hidden] {
  margin-left: auto;
  color: var(--color-primary);
  font-family: var(--font-ui);
}
</style>
