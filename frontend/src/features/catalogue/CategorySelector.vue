<script setup lang="ts">
import { useI18n } from "vue-i18n";
import CategoryIcon from "./CategoryIcon.vue";
import type { CategoryOption, Kind } from "./categoryOptions";
defineProps<{ options: CategoryOption[]; active?: Kind; total?: number }>();
const emit = defineEmits<{ choose: [category?: Kind] }>();
const { t } = useI18n({
  useScope: "local",
  messages: {
    de: { categories: "Kategorien", filter: "Filter", all: "Alle Kategorien" },
    en: { categories: "Categories", filter: "Filter", all: "All categories" },
  },
});
function choose(e: Event) {
  if (e.target instanceof HTMLSelectElement)
    emit("choose", (e.target.value as Kind) || undefined);
}
</script>
<template>
  <div class="categories">
    <div class="desktop">
      <h2>{{ t("categories") }}</h2>
      <div role="group" :aria-label="t('categories')">
        <button type="button" :aria-current="!active" @click="emit('choose')">
          <CategoryIcon compact />{{ t("all") }}<span>{{ total }}</span>
        </button>
        <button
          v-for="option in options"
          :key="option.id"
          type="button"
          :aria-current="option.id === active"
          @click="emit('choose', option.id)"
        >
          <CategoryIcon compact :kind="option.id" /><slot
            :id="option.id"
          /><span>{{ option.count }}</span>
        </button>
      </div>
    </div>
    <label
      >{{ t("filter")
      }}<select :value="active ?? ''" @change="choose">
        <option value="">
          {{ t("all") }}{{ total === undefined ? "" : " (" + total + ")" }}
        </option>
        <option v-for="option in options" :value="option.id" :key="option.id">
          <slot :id="option.id" />{{
            option.count === undefined ? "" : " (" + option.count + ")"
          }}
        </option>
      </select></label
    >
  </div>
</template>
<style scoped lang="scss">
h2 {
  font: var(--font-entry);
  font-size: 1.5rem;
  margin: 0 0 var(--space-md);
}
[role="group"] {
  padding: var(--space-xs);
  background: var(--panel-background);
  border: var(--panel-border);
  border-radius: var(--radius-panel);
}
button {
  display: flex;
  align-items: center;
  width: 100%;
  text-align: left;
  gap: var(--space-sm);
  padding: var(--space-sm);
  min-height: 3.25rem;
  color: var(--color-text);
  border: 1px solid transparent;
  &[aria-current="true"],
  &:hover {
    border-color: var(--color-accent);
    background: color-mix(
      in srgb,
      var(--color-accent) 9%,
      var(--color-surface)
    );
  }
  &[aria-current="true"] {
    color: var(--color-accent);
  }
  span {
    margin-left: auto;
    font: var(--font-small);
  }
}
label {
  display: none;
}
@media (max-width: 700px) {
  .desktop {
    display: none;
  }
  label {
    display: flex;
    align-items: center;
    gap: var(--space-sm);
    font: var(--font-control);
    color: var(--color-primary);
  }
  select {
    min-height: var(--control-height);
    flex: 1;
    min-width: 0;
    font: inherit;
    color: inherit;
    padding: 0 2rem 0 var(--space-sm);
    border: var(--panel-border);
    border-radius: var(--radius-control);
    appearance: none;
    background:
      linear-gradient(45deg, transparent 50%, currentColor 50%) right 17px
        center / 5px 5px no-repeat,
      linear-gradient(135deg, currentColor 50%, transparent 50%) right 12px
        center / 5px 5px no-repeat,
      var(--color-surface);
  }
  option {
    background: var(--color-surface);
  }
}
</style>
