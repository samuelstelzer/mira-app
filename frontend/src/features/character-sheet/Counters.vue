<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import type {
  CounterPool,
  ResourceIntent,
  ResourcePreview,
} from "./resourceChoiceViewModel";
import CounterCard from "./CounterCard.vue";
import AmountAction from "./AmountAction.vue";
const props = defineProps<{
  pools: CounterPool[];
  previews: ResourcePreview[];
  active?: boolean;
  blocked?: boolean;
  draftBlocked?: boolean;
}>();
const emit = defineEmits<{ action: [intent: ResourceIntent] }>();
const { t } = useI18n();
function matches(row: CounterPool, p: ResourcePreview) {
  return p.counter?.sourceId === row.sourceId && p.counter.key === row.key;
}
const removed = computed(() =>
  props.previews.filter(
    (p) => p.counter && !props.pools.some((row) => matches(row, p)),
  ),
);
</script>
<template>
  <section v-if="pools.length || removed.length" :aria-label="t('counters')">
    <h2>{{ t("counters") }}</h2>
    <p v-if="!active">{{ t("diceActive") }}</p>
    <div class="pools">
      <CounterCard
        v-for="row in pools"
        :key="JSON.stringify([row.sourceId, row.key])"
        :row="row"
        :active="active"
        :blocked="blocked"
        :draft-blocked="draftBlocked"
        :preview="previews.find((p) => matches(row, p))"
        @action="emit('action', $event)"
      />
      <article v-for="p in removed" :key="p.id">
        <template v-if="p.counter">
          <h3>{{ p.counter.sourceId }} · {{ p.counter.key }}</h3>
          <p>{{ t("counterRemoved") }}</p>
          <AmountAction :preview="p" @action="emit('action', $event)" />
        </template>
      </article>
    </div>
  </section>
</template>
<style scoped lang="scss">
section {
  padding: var(--space-md);
  border: var(--panel-border);
  border-radius: var(--radius-panel);
  background: var(--panel-background);
  box-shadow: var(--shadow-panel);
  overflow-wrap: anywhere;
}
h2,
h3,
p {
  margin: 0;
}
h2 {
  font: var(--font-message);
  color: var(--color-primary);
}
.pools {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr));
  gap: var(--space-md);
  margin-top: var(--space-md);
}
</style>
