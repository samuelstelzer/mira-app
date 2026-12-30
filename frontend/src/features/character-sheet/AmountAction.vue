<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import type {
  DicePool,
  CounterPool,
  ResourceIntent,
  ResourcePreview,
} from "./resourceChoiceViewModel";
const props = defineProps<{
  row?: DicePool | CounterPool;
  preview?: ResourcePreview;
  active?: boolean;
  blocked?: boolean;
  draftBlocked?: boolean;
}>();
const emit = defineEmits<{ action: [intent: ResourceIntent] }>();
const { t, locale } = useI18n();
const input = computed(
  () =>
    props.preview?.unsavedInput ??
    props.preview?.counter?.input ??
    props.preview?.dice?.input ??
    "1",
);
const minimum = computed(() =>
  props.row && "unit" in props.row ? (props.row.minimum ?? 0) : 0,
);
const limit = computed(() => (props.preview?.remaining ?? 0) - minimum.value);
const fixed = computed(() => props.preview?.counter?.linkKey);
const linked = computed(() =>
  props.row && "unit" in props.row
    ? props.row.links.find((l) => l.key === fixed.value)
    : undefined,
);
const usable = computed(
  () =>
    props.active &&
    !!props.row?.remaining &&
    props.row.remaining > minimum.value &&
    (!fixed.value ||
      (linked.value?.cost === Number(input.value) &&
        Number(input.value) <= props.row.remaining - minimum.value)) &&
    props.row.remaining <= props.row.maximum,
);
const invalid = computed(
  () => !/^[1-9][0-9]*$/.test(input.value) || Number(input.value) > limit.value,
);
const field = ref<HTMLInputElement>();
const primary = ref<HTMLButtonElement>();
const status = ref<HTMLElement>();
let restore = false;
watch(
  () => props.preview?.state,
  () => {
    if (fixed.value && props.preview?.state === "draft") {
      primary.value?.focus();
      restore = false;
    } else if (restore) {
      (field.value ?? primary.value ?? status.value)?.focus({
        preventScroll: true,
      });
      restore = false;
    }
  },
  { flush: "post" },
);
function act(action: ResourceIntent["action"], value = input.value) {
  if (action === "confirm" && field.value && field.value.value !== input.value)
    return;
  restore = action !== "edit";
  if (!props.row) {
    if (action === "discard" && props.preview?.counter)
      emit("action", { action, counter: props.preview.counter });
    return;
  }
  if ("unit" in props.row) {
    const { sourceId, key } = props.row;
    emit("action", {
      action,
      counter: { sourceId, key, input: value, linkKey: fixed.value },
    });
    return;
  }
  const { classId, die } = props.row;
  emit("action", { action, dice: { classId, die, input: value } });
}
function edit(event: Event) {
  if (event.target instanceof HTMLInputElement) act("edit", event.target.value);
}
</script>
<template>
  <div
    v-if="usable || preview"
    class="action"
    @keydown.enter="$event.repeat && $event.preventDefault()"
  >
    <p v-if="preview?.unsavedInput !== undefined" class="warning">
      {{ t("slotStorage") }}
    </p>
    <p v-if="fixed">
      {{
        t("fixedCost", {
          name: (locale === "en" ? linked?.name.en : linked?.name.de) ?? fixed,
          amount: input,
        })
      }}
    </p>
    <p v-if="fixed && preview?.state === 'rejected' && !usable">
      {{ t("costChanged") }}
    </p>
    <label v-if="preview?.state === 'draft' && !fixed"
      >{{
        row && "unit" in row
          ? t("counterAmount", { unit: t(row.unit) })
          : t("diceAmount")
      }}
      <input
        ref="field"
        inputmode="numeric"
        autocomplete="off"
        :value="input"
        :aria-invalid="invalid"
        :disabled="draftBlocked ?? blocked"
        @input="edit"
      />
    </label>
    <p
      v-if="preview"
      ref="status"
      role="status"
      tabindex="-1"
      :class="{
        warning:
          invalid ||
          preview.state === 'pending' ||
          preview.state === 'rejected',
      }"
    >
      {{
        invalid
          ? preview.state === "rejected"
            ? t("diceChanged", { amount: input, before: preview.remaining })
            : limit === 1 && row && "die" in row
              ? t("diceLast")
              : t("diceInvalid", { max: limit })
          : t(
              preview.state === "draft"
                ? "slotPreview"
                : preview.state === "pending"
                  ? "slotPending"
                  : preview.state === "saved"
                    ? "slotSaved"
                    : "slotRejected",
              {
                before: preview.remaining,
                after: preview.remaining - Number(input),
              },
            )
      }}
    </p>
    <template v-if="preview?.state !== 'pending' && preview?.state !== 'saved'">
      <button
        v-if="preview?.state === 'draft'"
        type="button"
        ref="primary"
        class="confirm"
        :disabled="
          blocked || invalid || !usable || preview.unsavedInput !== undefined
        "
        @click="$event.detail <= 1 && act('confirm')"
      >
        {{ t("diceConfirm") }}
      </button>
      <button
        v-else-if="usable && (!preview || preview.sameSession)"
        ref="primary"
        type="button"
        :disabled="draftBlocked ?? blocked"
        @click="$event.detail <= 1 && act('prepare')"
      >
        {{ t(preview ? "slotReview" : "diceUse") }}
      </button>
      <button
        v-if="preview"
        type="button"
        class="discard"
        @click="act('discard')"
      >
        {{ t("slotDiscard") }}
      </button>
    </template>
  </div>
</template>
<style scoped lang="scss">
.action,
label {
  display: grid;
  gap: var(--space-xs);
  font: var(--font-small);
}
p {
  margin: 0;
}
.warning {
  color: var(--color-warning);
}
button,
input {
  font: var(--font-control);
  min-height: var(--control-height);
  border: 1px solid currentColor;
  color: var(--color-primary);
  padding: var(--space-xs);
  border-radius: var(--radius-control);
  overflow-wrap: anywhere;
}
input {
  min-width: 0;
  width: 100%;
  box-sizing: border-box;
  background: var(--color-background);
  color: var(--color-text);
  padding-inline: var(--space-sm);
}
.confirm {
  background: var(--color-primary);
  color: var(--color-background);
}
.discard {
  border-color: transparent;
  color: var(--color-text);
}
button:disabled {
  opacity: 0.6;
}
</style>
