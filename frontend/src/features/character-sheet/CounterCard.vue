<script setup lang="ts">
import { computed, ref, nextTick } from "vue";
import { useI18n } from "vue-i18n";
import RefreshValue from "@/shared/RefreshValue.vue";
import AmountAction from "./AmountAction.vue";
import type {
  CounterPool,
  ResourceIntent,
  ResourcePreview,
} from "./resourceChoiceViewModel";
const props = defineProps<{
  row: CounterPool;
  preview?: ResourcePreview;
  active?: boolean;
  blocked?: boolean;
  draftBlocked?: boolean;
}>();
const emit = defineEmits<{ action: [intent: ResourceIntent] }>();
const { t, locale } = useI18n();
const lang = computed(() => (locale.value === "en" ? "en" : "de"));
const available = computed(
  () => (props.row.remaining ?? 0) - (props.row.minimum ?? 0),
);
const selected = ref<string>();
const current = computed(() =>
  props.row.links.find((l) => l.key === selected.value),
);
const detail = ref<HTMLElement>();
const title = ref<HTMLElement>();
async function open(key?: string) {
  selected.value = key;
  await nextTick();
  (key ? detail.value : title.value)?.focus();
}
function record() {
  const link = current.value;
  if (
    !link ||
    props.preview ||
    !props.active ||
    props.draftBlocked ||
    link.cost > available.value
  )
    return;
  const { sourceId, key } = props.row;
  emit("action", {
    action: "prepare",
    counter: { sourceId, key, linkKey: link.key, input: String(link.cost) },
  });
}
</script>
<template>
  <article :aria-label="row.name[lang] + ' · ' + row.source[lang]">
    <p class="source">{{ row.source[lang] }}</p>
    <h3 ref="title" tabindex="-1">{{ row.name[lang] }}</h3>
    <p class="balance">
      <RefreshValue :value="row.remaining ?? t('unknownSlots')" /> {{ " "
      }}<RefreshValue :value="row.maximum">{{
        t("ofMaximum", { maximum: row.maximum })
      }}</RefreshValue>
      · {{ t(row.unit) }}
    </p>
    <p>{{ t("minimum", { min: row.minimum ?? 0 }) }} · {{ t(row.recovery) }}</p>
    <p>{{ row.description[lang] }}</p>
    <p v-if="row.remaining === undefined" class="warning">
      {{ t("diceMissing") }}
    </p>
    <p v-else-if="available === 0" class="warning">{{ t("atMinimum") }}</p>
    <AmountAction
      :row="row"
      :preview="preview"
      :blocked="blocked"
      :draft-blocked="draftBlocked"
      :active="active"
      @action="emit('action', $event)"
    />
    <button
      v-for="link in row.links"
      :key="link.key"
      type="button"
      class="link"
      :aria-expanded="link.key === selected"
      @click="open(link.key)"
    >
      <span>{{
        t("fixedCost", { name: link.name[lang], amount: link.cost })
      }}</span>
      <span
        >{{ row.remaining ?? t("unknownSlots") }}
        {{ t("ofMaximum", { maximum: row.maximum }) }}</span
      >
    </button>
    <div v-if="current" class="detail">
      <h4 ref="detail" tabindex="-1">
        {{ t(current.itemId ? "itemLink" : "abilityLink") }} ·
        {{ current.name[lang] }}
      </h4>
      <p>
        {{ t("fixedCost", { name: row.name[lang], amount: current.cost }) }}
      </p>
      <p v-if="current.cost > available" class="warning">
        {{ t("costChanged") }}
      </p>
      <button
        v-if="active && !preview && current.cost <= available"
        type="button"
        :disabled="draftBlocked"
        @click="record"
      >
        {{ t("counterUse") }}
      </button>
      <button type="button" @click="open()">
        {{ t("counterBack", { name: row.name[lang] }) }}
      </button>
    </div>
  </article>
</template>
<style scoped lang="scss">
article,
.detail {
  display: grid;
  align-content: start;
  gap: var(--space-xs);
  font: var(--font-small);
  border-top: var(--panel-border);
  padding-top: var(--space-sm);
}
h3,
h4,
p {
  margin: 0;
}
h3,
.balance {
  font: var(--font-message);
}
h4 {
  font: var(--font-control);
}
.source,
.balance {
  color: var(--color-primary);
}
.warning {
  color: var(--color-warning);
}
button {
  color: var(--color-primary);
  min-height: var(--control-height);
  border: var(--panel-border);
  border-radius: var(--radius-control);
  padding: var(--space-xs);
  font: var(--font-control);
  overflow-wrap: anywhere;
}
.link {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  text-align: left;
  gap: var(--space-xs);
  border: 0;
  border-bottom: var(--panel-border);
  font: var(--font-small);
}
.link span:first-child {
  text-decoration: underline;
  text-underline-offset: 0.2em;
}
.link span:last-child {
  color: var(--color-text);
}
.detail {
  margin-block: var(--space-xs);
  padding: var(--space-sm);
  background: var(--color-shade);
  border-radius: var(--radius-control);
  border: none;
}
</style>
