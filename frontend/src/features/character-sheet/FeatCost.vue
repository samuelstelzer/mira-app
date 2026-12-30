<script setup lang="ts">
import { computed, ref, nextTick } from "vue";
import RefreshValue from "@/shared/RefreshValue.vue";
import { useI18n } from "vue-i18n";
import type { SpellSlotViewModel } from "@/features/resources";
import type {
  FeatCostViewModel,
  ResourceIntent,
  ResourcePreview,
} from "./resourceChoiceViewModel";
const props = defineProps<{
  feat?: FeatCostViewModel;
  shared?: SpellSlotViewModel;
  preview?: ResourcePreview;
  occupied: boolean;
  active?: boolean;
  blocked?: boolean;
  draftBlocked?: boolean;
}>();
const emit = defineEmits<{ action: [intent: ResourceIntent] }>();
const { t, locale } = useI18n();
const lang = computed(() => (locale.value === "en" ? "en" : "de"));
const pool = computed(() => props.feat?.pool);
const title = computed(
  () => pool.value?.source[lang.value] ?? props.preview?.feat,
);
const options = computed(() => {
  const slot = props.shared?.ranks?.find((r) => r.rank === 1);
  return (["allowance", "slot"] as const).map((kind) => {
    const free = kind === "allowance";
    const source = free ? pool.value : slot;
    const remaining = source?.remaining;
    const problem = !source
      ? t("slotUnavailable", { pool: t("sharedSlots"), rank: 1 })
      : remaining == null
        ? t("diceMissing")
        : remaining > source.maximum
          ? t("slotInvalid")
          : !remaining
            ? t(free ? "featEmpty" : "slotEmpty")
            : !free && props.occupied
              ? t("featOccupied")
              : undefined;
    return {
      kind,
      selected: !!props.preview && !!props.preview.counter === free,
      label: t(free ? "featFree" : "featSlot"),
      remaining,
      maximum: source?.maximum,
      choose: t(free ? "featFreeChoose" : "featSlotChoose"),
      confirm: t(free ? "featFreeConfirm" : "featSlotConfirm"),
      effect:
        problem ??
        t(free ? "featFreeEffect" : "featSlotEffect", {
          after: (remaining ?? 0) - 1,
        }),
      usable: !problem,
      empty: free && remaining === 0,
    };
  });
});
const heading = ref<HTMLElement>();
const confirm = ref<HTMLButtonElement>();
const denied = ref(false);
async function act(
  kind: "allowance" | "slot",
  action: ResourceIntent["action"],
  event: MouseEvent,
) {
  if (event.detail > 1) return;
  denied.value = false;
  const payment = props.feat?.[kind] ?? props.preview;
  if (!payment) return;
  emit("action", { ...payment, action, draftId: props.preview?.id });
  await nextTick();
  (confirm.value ?? heading.value)?.focus({ preventScroll: true });
}
</script>
<template>
  <section
    :aria-label="title"
    @keydown.enter="$event.repeat && $event.preventDefault()"
  >
    <h2 ref="heading" tabindex="-1">{{ title }}</h2>
    <p v-if="!pool">{{ t("counterRemoved") }}</p>
    <template v-else>
      <p>{{ pool.description[lang] }}</p>
      <p v-if="!active">{{ t("diceActive") }}</p>
    </template>
    <div class="options">
      <article
        v-for="option in options"
        :key="option.kind"
        :class="{ selected: option.selected }"
      >
        <h3>{{ option.label }}</h3>
        <p v-if="option.maximum" class="count">
          <RefreshValue :value="option.remaining ?? t('unknown')" />{{ " "
          }}<RefreshValue :value="option.maximum">{{
            t("ofMaximum", { maximum: option.maximum })
          }}</RefreshValue>
        </p>
        <p
          v-if="
            pool &&
            (!option.selected ||
              preview?.state === 'draft' ||
              (preview?.state === 'rejected' && !option.usable))
          "
          :class="{ warning: !option.usable }"
          :role="
            option.selected && preview?.state === 'draft' ? 'status' : undefined
          "
        >
          {{
            preview && !option.selected && option.usable
              ? t("featUnchanged")
              : option.effect
          }}
        </p>
        <p v-if="option.empty && denied && !preview" role="alert">
          {{ t("featDenied") }}
        </p>
        <template v-if="preview && option.selected">
          <p v-if="preview.state !== 'draft'" role="status">
            {{
              t(
                preview.state === "pending"
                  ? "slotPending"
                  : preview.state === "saved"
                    ? "slotSaved"
                    : "slotRejected",
                { before: preview.remaining, after: preview.remaining - 1 },
              )
            }}
          </p>
          <button
            v-if="preview.state === 'draft'"
            :ref="(el) => (confirm = el as HTMLButtonElement)"
            class="confirm"
            type="button"
            :disabled="blocked || !active || !option.usable || !pool"
            @click="act(option.kind, 'confirm', $event)"
          >
            {{ option.confirm }}
          </button>
          <button
            v-if="
              preview.state === 'rejected' &&
              preview.sameSession &&
              pool &&
              active &&
              option.usable
            "
            type="button"
            :disabled="draftBlocked"
            @click="act(option.kind, 'prepare', $event)"
          >
            {{ t("slotReview") }}
          </button>
          <button
            v-if="preview.state === 'draft' || preview.state === 'rejected'"
            type="button"
            class="discard"
            @click="act(option.kind, 'discard', $event)"
          >
            {{ t("slotDiscard") }}
          </button>
        </template>
        <button
          v-else-if="
            !preview && pool && active && (option.usable || option.empty)
          "
          type="button"
          :disabled="draftBlocked"
          @click="
            option.empty ? (denied = true) : act(option.kind, 'prepare', $event)
          "
        >
          {{ option.choose }}
        </button>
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
h3 {
  font: var(--font-control);
}
p {
  font: var(--font-small);
}
.options {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr));
  gap: var(--space-sm);
  margin-top: var(--space-md);
}
article {
  display: flex;
  flex-direction: column;
  gap: var(--space-xs);
  padding: var(--space-sm);
  border: var(--panel-border);
  border-radius: var(--radius-control);
}
.selected {
  border-color: var(--color-primary);
}
.count {
  font: var(--font-message);
  color: var(--color-primary);
}
.warning {
  color: var(--color-warning);
}
button {
  margin-top: auto;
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
  margin-top: 0;
  border-color: transparent;
  color: var(--color-text);
}
button:disabled {
  opacity: 0.6;
}
</style>
