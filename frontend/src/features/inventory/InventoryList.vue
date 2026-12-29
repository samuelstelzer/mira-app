<script setup lang="ts">
import { computed, ref, useId } from "vue";
import { useI18n } from "vue-i18n";
import RefreshValue from "@/shared/RefreshValue.vue";
import CountEditor from "./CountEditor.vue";
import type {
  InventoryRowViewModel,
  CorrectionViewModel,
  CountActionViewModel,
} from "./inventoryRowViewModel";

const emit = defineEmits<{ count: [action: CountActionViewModel] }>();
const props = defineProps<{
  edits?: CorrectionViewModel[];
  editable?: boolean;
  writable?: boolean;
  saved?: { item: string; total: number };
  items: InventoryRowViewModel[];
  visible: boolean;
}>();
const { t, locale } = useI18n();
const group = useId();
const selected = ref<string>();
const chosen = computed(() => props.items.find((i) => i.id === selected.value));
function identity(id: string) {
  const item = props.items.find((i) => i.id === id);
  return item
    ? title(item) + " · " + t("copy", { code: item.code })
    : t("copy", { code: id });
}
const missing = computed(
  () =>
    selected.value && !props.items.some((item) => item.id === selected.value),
);
function title(item: InventoryRowViewModel) {
  const name = item.name;
  return name
    ? locale.value === "en"
      ? (name.en ?? name.de)
      : name.de
    : t("unnamedItem");
}
</script>

<template>
  <section v-if="visible" :aria-labelledby="group">
    <h2 :id="group">{{ t("inventory") }}</h2>
    <p
      v-if="
        missing &&
        saved?.item !== selected &&
        !edits?.some((d) => d.item === selected)
      "
      role="status"
    >
      {{ t("missingCopy", { id: selected }) }}
    </p>
    <ul v-if="items.length">
      <li v-for="item in items" :key="item.id">
        <label>
          <input
            type="radio"
            :name="group"
            :value="item.id"
            v-model="selected"
          />
          <span>
            <RefreshValue :value="title(item)" />
            <small>{{ t("copy", { code: item.code }) }}</small>
          </span>
          <span class="quantity"
            ><RefreshValue :value="t('quantity', { count: item.quantity })"
          /></span>
        </label>
      </li>
    </ul>
    <p v-else>{{ t("emptyInventory") }}</p>
    <button
      v-if="chosen?.basis && !edits?.some((d) => d.item === chosen?.id)"
      type="button"
      :disabled="!editable"
      @click="
        emit('count', {
          kind: 'edit',
          item: chosen.id,
          input: String(chosen.quantity),
        })
      "
    >
      {{ t("correctCount") }}
    </button>
    <CountEditor
      v-for="edit in edits"
      :key="edit.item"
      :title="identity(edit.item)"
      :current="items.find((i) => i.id === edit.item)?.quantity"
      :edit="edit"
      :editable="editable"
      :writable="writable"
      @count="emit('count', $event)"
    />
    <p v-if="saved" role="status" class="saved">
      {{ identity(saved.item) }} ·
      {{
        t(saved.total === 0 ? "removedStack" : "savedCount", { n: saved.total })
      }}
    </p>
  </section>
</template>

<style scoped lang="scss">
section {
  background: var(--panel-background);
  border: var(--panel-border);
  border-radius: var(--radius-panel);
  padding: var(--space-md);
  overflow-wrap: anywhere;
}
h2 {
  font: var(--font-message);
  color: var(--color-primary);
  margin: 0;
}
ul {
  list-style: none;
  padding: 0;
  margin: var(--space-sm) 0 0;
}
li {
  border-top: var(--panel-border);
  padding-block: var(--space-xs);
}
label {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) minmax(0, max-content);
  gap: var(--space-sm);
  align-items: center;
  cursor: pointer;
  min-height: var(--control-height);
  padding: var(--space-sm);
  border-radius: var(--radius-control);
  &:has(:checked),
  &:hover {
    background: var(--color-shade);
  }
  &:has(:focus-visible) {
    outline: var(--focus-ring);
  }
}
input {
  accent-color: var(--color-accent);
  margin: 0;
  width: 1.1rem;
  height: 1.1rem;
}
small {
  display: block;
  font: var(--font-small);
  color: var(--color-accent);
  font-variant-numeric: tabular-nums;
}
button {
  margin-top: var(--space-sm);
  border: 1px solid currentColor;
  padding: var(--space-sm) var(--space-md);
  max-width: 100%;
}
.saved {
  color: var(--color-primary);
}
.quantity {
  font: var(--font-control);
}
p {
  font: var(--font-control);
  margin-bottom: 0;
}
[role="status"] {
  color: var(--color-warning);
}
</style>
