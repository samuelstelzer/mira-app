<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import type {
  ResourcePreview,
  ResourceIntent,
} from "./resourceChoiceViewModel";
const props = defineProps<{
  rank: number;
  remaining: number | null;
  maximum: number;
  pactSourceId?: string;
  active?: boolean;
  blocked?: boolean;
  previews: ResourcePreview[];
}>();
const emit = defineEmits<{ action: [intent: ResourceIntent] }>();
const { t } = useI18n();
const preview = computed(() =>
  props.previews.find(
    (p) => p.rank === props.rank && p.pactSourceId === props.pactSourceId,
  ),
);
const usable = computed(
  () => props.active && !!props.remaining && props.remaining <= props.maximum,
);
const primary = ref<HTMLButtonElement>();
const status = ref<HTMLElement>();
const restore = ref(false);
watch(
  () => preview.value?.state,
  () => {
    if (restore.value) {
      (primary.value ?? status.value)?.focus({ preventScroll: true });
      restore.value = false;
    }
  },
  { flush: "post" },
);
// Enter can repeat on the new focus target before the first key release.
function preventRepeat(event: KeyboardEvent) {
  if (event.repeat) event.preventDefault();
}
function act(action: ResourceIntent["action"], event: MouseEvent) {
  if (action !== "discard" && event.detail > 1) return;
  restore.value = true;
  emit("action", {
    action,
    rank: props.rank,
    pactSourceId: props.pactSourceId,
  });
}
</script>
<template>
  <p v-if="preview?.feat">{{ t("featReserved") }}</p>
  <div
    class="action"
    v-else-if="active || preview"
    @keydown.enter="preventRepeat"
  >
    <p v-if="remaining === 0">{{ t("slotEmpty") }}</p>
    <p v-else-if="remaining !== null && remaining > maximum">
      {{ t("slotInvalid") }}
    </p>
    <p
      v-if="preview"
      ref="status"
      role="status"
      tabindex="-1"
      :class="{
        warning: preview.state === 'pending' || preview.state === 'rejected',
      }"
    >
      <span v-if="preview.activate && preview.state !== 'rejected'">
        {{
          t(preview.activate === "start" ? "slotStart" : "slotResume", {
            number: preview.evening,
          })
        }}
      </span>
      {{
        t(
          preview.state === "draft"
            ? "slotPreview"
            : preview.state === "pending"
              ? "slotPending"
              : preview.state === "saved"
                ? "slotSaved"
                : "slotRejected",
          { before: preview.remaining, after: preview.remaining - 1 },
        )
      }}
    </p>
    <template v-if="preview?.state !== 'pending' && preview?.state !== 'saved'">
      <button
        v-if="preview?.state === 'draft'"
        ref="primary"
        type="button"
        class="confirm"
        :disabled="blocked || !usable"
        @click="act('confirm', $event)"
      >
        {{
          t(
            preview.activate === "start"
              ? "slotConfirmStart"
              : preview.activate === "resume"
                ? "slotConfirmResume"
                : "slotConfirm",
          )
        }}
      </button>
      <button
        v-else-if="usable && (!preview || preview.sameSession)"
        ref="primary"
        type="button"
        :disabled="blocked"
        @click="act('prepare', $event)"
      >
        {{ t(preview ? "slotReview" : "slotChoose") }}
      </button>
      <button
        v-if="preview"
        type="button"
        class="discard"
        @click="act('discard', $event)"
      >
        {{ t("slotDiscard") }}
      </button>
    </template>
  </div>
</template>
<style scoped lang="scss">
.action {
  display: grid;
  gap: var(--space-xs);
  margin-top: var(--space-xs);
}
p {
  font: var(--font-small);
  margin: 0;
}
p span {
  display: block;
}
.warning {
  color: var(--color-warning);
}
button {
  font: var(--font-control);
  min-height: var(--control-height);
  border: 1px solid currentColor;
  color: var(--color-primary);
  padding: var(--space-xs);
  border-radius: var(--radius-control);
  overflow-wrap: anywhere;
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
