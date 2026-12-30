<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import type {
  DicePool,
  ResourceIntent,
  ResourcePreview,
} from "./resourceChoiceViewModel";
const props = defineProps<{
  row: DicePool;
  preview?: ResourcePreview;
  active?: boolean;
  blocked?: boolean;
  draftBlocked?: boolean;
}>();
const emit = defineEmits<{ action: [intent: ResourceIntent] }>();
const { t } = useI18n();
const input = computed(() => props.preview?.dice?.input ?? "1");
const usable = computed(
  () =>
    props.active &&
    !!props.row.remaining &&
    props.row.remaining <= props.row.maximum,
);
const invalid = computed(
  () =>
    !/^[1-9][0-9]*$/.test(input.value) ||
    Number(input.value) > (props.preview?.remaining ?? 0),
);
const field = ref<HTMLInputElement>();
const primary = ref<HTMLButtonElement>();
const status = ref<HTMLElement>();
let restore = false;
watch(
  () => props.preview?.state,
  () => {
    if (restore) {
      (field.value ?? primary.value ?? status.value)?.focus({
        preventScroll: true,
      });
      restore = false;
    }
  },
  { flush: "post" },
);
function act(action: ResourceIntent["action"], value = input.value) {
  restore = action !== "edit";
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
    <label v-if="preview?.state === 'draft'"
      >{{ t("diceAmount") }}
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
            : preview.remaining === 1
              ? t("diceLast")
              : t("diceInvalid", { max: preview.remaining })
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
        class="confirm"
        :disabled="blocked || invalid || !usable"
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
