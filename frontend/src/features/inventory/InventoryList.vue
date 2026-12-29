<script setup lang="ts">
import { computed, ref, useId } from "vue";
import { useI18n } from "vue-i18n";
import RefreshValue from "@/shared/RefreshValue.vue";
import type { InventoryRowViewModel } from "./inventoryRowViewModel";

const props = defineProps<{
  items: InventoryRowViewModel[];
  visible: boolean;
}>();
const { t, locale } = useI18n();
const group = useId();
const selected = ref<string>();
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
    <p v-if="missing" role="status">{{ t("missingCopy", { id: selected }) }}</p>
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
          <span class="quantity">{{
            t("quantity", { count: item.quantity })
          }}</span>
        </label>
      </li>
    </ul>
    <p v-else>{{ t("emptyInventory") }}</p>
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
  grid-template-columns: auto minmax(0, 1fr) auto;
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
