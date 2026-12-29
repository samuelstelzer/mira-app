<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { ref, watch } from "vue";
const props = defineProps<{
  number: number;
  timing?: { startedAt: Date; lastActivityAt: Date };
  state?: "sending" | "uncertain" | "rejected" | "pending" | "confirmed";
  disabled: boolean;
}>();
defineEmits<{ confirm: [] }>();
const { t, locale } = useI18n();
const heading = ref<HTMLElement>();
watch(
  () => props.timing,
  (value, previous) => {
    if (value && !previous) heading.value?.focus();
  },
  { flush: "post" },
);
function time(value: Date) {
  return value.toLocaleString(locale.value, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}
</script>

<template>
  <section class="play" :aria-label="t('play')">
    <div>
      <h2 tabindex="-1" ref="heading">{{ t("evening", { number }) }}</h2>
      <span v-if="timing" class="active" role="status">{{ t("playing") }}</span>
      <span v-else>{{ t("unassigned") }}</span>
    </div>
    <dl v-if="timing">
      <div>
        <dt>{{ t("started") }}</dt>
        <dd>
          <time :datetime="timing.startedAt.toISOString()">{{
            time(timing.startedAt)
          }}</time>
        </dd>
      </div>
      <div>
        <dt>{{ t("activity") }}</dt>
        <dd>
          <time :datetime="timing.lastActivityAt.toISOString()">{{
            time(timing.lastActivityAt)
          }}</time>
        </dd>
      </div>
    </dl>
    <template v-else>
      <button
        type="button"
        :disabled="disabled || state === 'sending'"
        @click="$emit('confirm')"
      >
        <svg
          v-if="!state"
          width="17"
          height="17"
          viewBox="0 0 16 16"
          aria-hidden="true"
        >
          <path d="M3 1.5v13L14 8z" fill="currentColor" />
        </svg>
        {{
          t(
            state === "uncertain" || state === "confirmed"
              ? "checkStart"
              : state === "pending"
                ? "retryStart"
                : state === "sending"
                  ? "starting"
                  : "startPlay",
          )
        }}
      </button>
      <p v-if="state && state !== 'sending'" role="status">
        {{
          t(
            state === "rejected"
              ? "startRejected"
              : state === "confirmed"
                ? "startSaved"
                : state === "pending"
                  ? "startPending"
                  : "startUncertain",
          )
        }}
      </p>
    </template>
  </section>
</template>

<style scoped lang="scss">
.play,
dl,
button {
  display: flex;
  align-items: center;
  gap: var(--space-md);
  flex-wrap: wrap;
}
.play {
  justify-content: space-between;
  background: var(--panel-background);
  border: var(--panel-border);
  border-radius: var(--radius-panel);
  padding: var(--space-md) var(--space-lg);
  overflow-wrap: anywhere;
  font: var(--font-small);
}
h2,
dl,
dd,
p {
  margin: 0;
}
h2 {
  margin-bottom: var(--space-xs);
  font: var(--font-message);
  color: var(--color-primary);
}
.active {
  color: var(--color-success);
  font: var(--font-control);
}
dl {
  gap: var(--space-sm) var(--space-lg);
}
dt {
  color: var(--color-primary);
  font: var(--font-label);
}
p {
  flex-basis: 100%;
  color: var(--color-warning);
}
button {
  justify-content: center;
  gap: var(--space-sm);
  padding: var(--space-sm) var(--space-md);
  border-radius: var(--radius-control);
  background: var(--color-primary);
  color: var(--color-background);
  font: var(--font-control);
}
button:enabled:hover {
  background: var(--color-text);
}
@media (max-width: 26rem) {
  button {
    width: 100%;
  }
}
</style>
