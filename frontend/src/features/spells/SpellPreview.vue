<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import type { PreviewChoice, SpellPreviewModel } from "./spellRowViewModel";

const props = defineProps<{
  preview: SpellPreviewModel;
  name: string;
  source: string;
  modelValue?: PreviewChoice;
}>();
const emit = defineEmits<{ "update:modelValue": [choice: PreviewChoice] }>();
const { t, locale } = useI18n();
const ranks = computed(() =>
  Array.from(
    { length: 10 - props.preview.minimum },
    (_, i) => props.preview.minimum + i,
  ),
);
const result = computed(() => {
  const { preview, modelValue: choice } = props;
  const rank =
    choice && ranks.value.includes(choice.rank) ? choice.rank : preview.minimum;
  const cost =
    preview.allowsFree && (!preview.allowsSlot || choice?.cost !== "slot")
      ? "free"
      : "slot";
  return preview.calculate(rank, cost);
});
const formula = computed(() => {
  const { dice, sides, bonus } = result.value;
  const suffix =
    bonus === 0 ? "" : (bonus > 0 ? " + " : " − ") + Math.abs(bonus);
  return dice + (locale.value === "en" ? "d" : "W") + sides + suffix;
});
function change(event: Event, field: "rank" | "cost") {
  const target = event.currentTarget;
  if (!(target instanceof HTMLSelectElement)) return;
  const { rank, cost } = result.value;
  if (field === "rank")
    emit("update:modelValue", { rank: Number(target.value), cost });
  else if (target.value === "free" || target.value === "slot")
    emit("update:modelValue", { rank, cost: target.value });
}
</script>
<template>
  <div
    class="preview"
    role="group"
    :aria-label="t('previewTitle') + ' · ' + name + ' · ' + source"
  >
    <div class="fields">
      <select
        :aria-label="t('previewRank')"
        :value="result.rank"
        @change="change($event, 'rank')"
      >
        <option v-for="rank in ranks" :key="rank" :value="rank">
          {{ t("rank", { rank }) }}
        </option>
      </select>
      <select
        v-if="preview.allowsFree && preview.allowsSlot"
        :aria-label="t('previewCost')"
        :value="result.cost"
        @change="change($event, 'cost')"
      >
        <option value="free">{{ t("freeChoice") }}</option>
        <option value="slot">{{ t("slotChoice") }}</option>
      </select>
    </div>
    <div aria-live="polite">
      <strong>{{ t("previewTitle") }} · {{ formula }}</strong>
      <span>{{
        result.cost === "free"
          ? t("freeCost")
          : t("slotRank", { rank: result.rank })
      }}</span>
      <span v-if="result.reason" class="warning">{{
        result.reason === "noCapacity"
          ? t("missingSlot", { rank: result.rank })
          : result.reason === "rankForbidden"
            ? t("rankForbidden")
            : t("grantUnavailable")
      }}</span>
    </div>
  </div>
</template>
<style scoped lang="scss">
.preview {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-sm) var(--space-md);
  padding: var(--space-sm);
  border-radius: var(--radius-control);
  margin: var(--space-sm) 0;
  background: var(--color-shade);
  font: var(--font-control);
  overflow-wrap: anywhere;
}
.fields {
  flex: 1 1 14rem;
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-xs);
}
select {
  min-width: 0;
  flex: 1 1 6rem;
  min-height: var(--control-height);
  color: var(--color-text);
  border: var(--panel-border);
  border-radius: var(--radius-control);
  background: var(--color-surface);
  font: inherit;
  padding: 0 var(--space-xs);
}
select + select {
  flex-basis: 9rem;
}
span {
  display: block;
}
strong {
  color: var(--color-primary);
}
.warning {
  color: var(--color-warning);
}
</style>
