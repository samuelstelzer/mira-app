<script setup lang="ts">
import { onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import type { Kind, CategoryOption } from "./categoryOptions";
import CategoryIcon from "./CategoryIcon.vue";
const props = defineProps<{
  categories: CategoryOption[];
  restore?: { category: Kind; top: number };
}>();
const emit = defineEmits<{ open: [id: Kind]; lost: [] }>();
const { t } = useI18n({
  useScope: "local",
  messages: {
    de: { categories: "Kategorien", entries: "Eintrag | Einträge" },
    en: { categories: "Categories", entries: "entry | entries" },
  },
});
const choices = ref<HTMLButtonElement[]>([]);
onMounted(() => {
  const restore = props.restore;
  if (!restore) return;
  const target = choices.value.find((b) => b.value === restore.category);
  if (!target) {
    emit("lost");
    return;
  }
  scrollTo(0, restore.top);
  target.focus({ preventScroll: true });
});
</script>
<template>
  <h2>{{ t("categories") }}</h2>
  <ul>
    <li v-for="{ id, count } in categories" :key="id">
      <button type="button" ref="choices" :value="id" @click="emit('open', id)">
        <CategoryIcon :kind="id" /><span class="name"
          ><slot :id="id" /><span class="count"
            >{{ count }}
            <span v-if="count !== undefined">{{
              t("entries", count)
            }}</span></span
          ></span
        >
        <span aria-hidden="true">›</span>
      </button>
    </li>
  </ul>
</template>
<style scoped lang="scss">
h2 {
  font: var(--font-entry);
  font-size: 1.5rem;
  margin: 0 0 var(--space-md);
}
ul {
  list-style: none;
  padding: 0;
  margin: 0;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--space-md);
}
button {
  display: flex;
  width: 100%;
  height: 100%;
  align-items: center;
  gap: var(--space-md);
  padding: 1.3rem var(--space-md);
  background: var(--panel-background);
  border: var(--panel-border);
  border-radius: var(--radius-panel);
  box-shadow: var(--shadow-panel);
  text-align: left;
  &:hover {
    border-color: var(--color-accent);
    background: color-mix(
      in srgb,
      var(--color-accent) 9%,
      var(--color-surface)
    );
  }
}
.name {
  color: var(--color-text);
  font: var(--font-entry);
  flex: 1;
}
.count {
  display: block;
  font: var(--font-small);
  margin-top: 3px;
}
span[aria-hidden] {
  font: var(--font-entry);
}
@media (max-width: 940px) {
  ul {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 570px) {
  ul {
    grid-template-columns: 1fr;
  }
  button {
    padding: 0.75rem var(--space-md);
  }
  .name {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-sm);
    font-size: 1.2rem;
  }
  .count span {
    display: none;
  }
}
</style>
