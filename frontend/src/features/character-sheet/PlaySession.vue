<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { computed, ref, watch } from "vue";
const props = defineProps<{
  number: number;
  loadedAt?: Date;
  timing?: {
    startedAt: Date;
    lastActivityAt: Date;
    status: "active" | "paused";
    playedMs: number;
  };
  savedAction?: "start" | "pause" | "resume";
  state?: "sending" | "uncertain" | "rejected" | "pending" | "confirmed";
  disabled: boolean;
}>();
const emit = defineEmits<{ confirm: [] }>();
function confirm(event: MouseEvent) {
  // The second click can land on the opposite action after a fast refresh.
  if (event.detail > 1) return;
  emit("confirm");
}
const { t, locale } = useI18n();
const heading = ref<HTMLElement>();
watch(
  () => props.timing?.status,
  (value, previous) => {
    if (value && previous !== value) heading.value?.focus();
  },
  { flush: "post" },
);
const paused = computed(() => props.timing?.status === "paused");
const statusLabel = computed(() => {
  if (props.state && props.state !== "rejected")
    return paused.value ? "lastPaused" : "lastPlaying";
  return paused.value ? "paused" : "playing";
});
const elapsed = ref(0);
watch(
  () => props.timing,
  (timing, _, onCleanup) => {
    elapsed.value = 0;
    if (timing?.status !== "active") return;
    const start = props.loadedAt?.getTime() ?? Date.now();
    function tick() {
      elapsed.value = Math.max(0, Date.now() - start);
    }
    tick();
    const interval = setInterval(tick, 1000);
    onCleanup(() => clearInterval(interval));
  },
  { immediate: true },
);
const duration = computed(() => {
  const minutes = Math.floor(
    ((props.timing?.playedMs ?? 0) + elapsed.value) / 60000,
  );
  return t("hoursMinutes", {
    hours: Math.floor(minutes / 60),
    minutes: String(minutes % 60).padStart(2, "0"),
  });
});
const label = computed(() => {
  const { timing, state } = props;
  if (state === "confirmed")
    return props.savedAction === "start" ? "checkStart" : "checkPlay";
  if (state === "uncertain") return timing ? "checkPlay" : "checkStart";
  if (state === "sending") return timing ? "savingPlay" : "starting";
  if (state === "pending")
    return !timing ? "retryStart" : paused.value ? "retryResume" : "retryPause";
  return !timing ? "startPlay" : paused.value ? "resumePlay" : "pausePlay";
});
const message = computed(() => {
  const { timing, state } = props;
  if (state === "rejected") return timing ? "changeRejected" : "startRejected";
  if (state === "confirmed")
    return props.savedAction === "pause"
      ? "pauseSaved"
      : props.savedAction === "resume"
        ? "resumeSaved"
        : "startSaved";
  if (state === "pending") return timing ? "changePending" : "startPending";
  return timing ? "changeUncertain" : "startUncertain";
});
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
      <span v-if="timing" class="active" :class="{ paused }" role="status">{{
        t(statusLabel)
      }}</span>
      <span v-else-if="!savedAction">{{ t("unassigned") }}</span>
    </div>
    <dl v-if="timing">
      <div>
        <dt>{{ t("duration") }}</dt>
        <dd class="duration">{{ duration }}</dd>
      </div>
      <div v-if="!paused">
        <dt>{{ t("started") }}</dt>
        <dd>
          <time :datetime="timing.startedAt.toISOString()">{{
            time(timing.startedAt)
          }}</time>
        </dd>
      </div>
      <div v-if="!paused">
        <dt>{{ t("activity") }}</dt>
        <dd>
          <time :datetime="timing.lastActivityAt.toISOString()">{{
            time(timing.lastActivityAt)
          }}</time>
        </dd>
      </div>
    </dl>

    <button
      type="button"
      :disabled="disabled || state === 'sending'"
      :key="label"
      :data-session-retry="
        state === 'pending' || state === 'uncertain' || state === 'confirmed'
          ? ''
          : undefined
      "
      @click="confirm"
    >
      <svg
        v-if="!state && (!timing || paused)"
        width="17"
        height="17"
        viewBox="0 0 16 16"
        aria-hidden="true"
      >
        <path d="M3 1.5v13L14 8z" fill="currentColor" />
      </svg>
      <svg
        v-else-if="!state"
        width="17"
        height="17"
        viewBox="0 0 16 16"
        aria-hidden="true"
      >
        <path d="M3 2h3.5v12H3zM9.5 2H13v12H9.5z" fill="currentColor" />
      </svg>
      {{ t(label) }}
    </button>
    <p v-if="state && state !== 'sending'" role="status">{{ t(message) }}</p>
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
.paused {
  color: var(--color-primary);
}
.duration {
  font: var(--font-control);
  font-variant-numeric: tabular-nums;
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
  min-height: 44px;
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
