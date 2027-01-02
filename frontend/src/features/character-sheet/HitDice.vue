<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import RefreshValue from "@/shared/RefreshValue.vue";
import type {
  DicePool,
  ResourcePreview,
  ResourceIntent,
} from "./resourceChoiceViewModel";
import AmountAction from "./AmountAction.vue";
const props = defineProps<{
  pools: DicePool[];
  previews: ResourcePreview[];
  active?: boolean;
  blocked?: boolean;
  draftBlocked?: boolean;
}>();
const emit = defineEmits<{ action: [intent: ResourceIntent] }>();
const { t, locale } = useI18n();
function matches(row: DicePool, preview: ResourcePreview) {
  return preview.dice?.classId === row.classId && preview.dice.die === row.die;
}
const removed = computed(() =>
  props.previews.filter(
    (p) => p.dice && !props.pools.some((row) => matches(row, p)),
  ),
);
</script>
<template>
  <section v-if="pools.length || removed.length" :aria-label="t('hitDice')">
    <h2>{{ t("hitDice") }}</h2>
    <p>
      {{ pools[0]?.recovery ? t(pools[0].recovery) : t("diceUnknownRecovery") }}
    </p>
    <p v-if="!active">{{ t("diceActive") }}</p>
    <div class="pools">
      <article
        v-for="row in pools"
        :key="row.classId"
        :aria-label="t('dieLabel', { die: row.die })"
      >
        <h3>
          <span>{{ t("dieLabel", { die: row.die }) }}</span>
          {{
            (locale === "en" ? row.source?.name?.en : undefined) ??
            row.source?.name?.de ??
            row.classId
          }}
          {{ row.source?.edition }}
        </h3>
        <p class="balance">
          <RefreshValue :value="row.remaining ?? t('unknownSlots')" /> {{ " "
          }}<RefreshValue :value="row.maximum">{{
            t("ofMaximum", { maximum: row.maximum })
          }}</RefreshValue>
        </p>
        <p v-if="row.remaining === null">{{ t("diceMissing") }}</p>
        <p v-else-if="row.remaining === 0">{{ t("diceEmpty") }}</p>
        <p v-else-if="row.remaining > row.maximum">{{ t("slotInvalid") }}</p>
        <AmountAction
          :row="row"
          :active="active"
          :blocked="blocked"
          :draft-blocked="draftBlocked"
          :preview="previews.find((p) => matches(row, p))"
          @action="emit('action', $event)"
        />
      </article>
      <article v-for="p in removed" :key="p.id">
        <template v-if="p.dice">
          <h3>
            {{ p.dice.classId }} · {{ t("dieLabel", { die: p.dice.die }) }}
          </h3>
          <p>{{ t("diceRemoved") }}</p>
          <AmountAction
            :row="{ ...p.dice, maximum: 0, remaining: null }"
            :preview="p"
            @action="emit('action', $event)"
          />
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
h2,
.balance {
  font: var(--font-message);
  color: var(--color-primary);
}
p {
  font: var(--font-small);
}
h3 {
  font: var(--font-control);
}
h3 span {
  color: var(--color-primary);
  margin-right: var(--space-xs);
}
.pools {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr));
  gap: var(--space-md);
  margin-top: var(--space-sm);
}
article {
  border-top: var(--panel-border);
  padding-top: var(--space-sm);
  display: grid;
  align-content: start;
  gap: var(--space-xs);
}
</style>
