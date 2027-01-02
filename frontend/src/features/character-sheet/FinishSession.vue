<script setup lang="ts">
import { computed, ref, onMounted, onUnmounted, watch } from "vue";
import { useI18n } from "vue-i18n";
import SessionTimes from "./SessionTimes.vue";
import { finishDuration } from "./finishDuration";
const props = defineProps<{
  number: number;
  start: number;
  since: number;
  latest?: number;
  blocked?: boolean;
  timeline: { observedAt: number; boundaries: number[] };
  initialEnd: number;
  disabled: boolean;
  rejected: boolean;
  changed: boolean;
}>();
const emit = defineEmits<{
  confirm: [end: number];
  discard: [];
  edit: [end: number];
}>();
const { t } = useI18n();
const input = ref<HTMLInputElement>();
function localTime(value: number) {
  const date = new Date(value);
  return new Date(value - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}
const original = props.initialEnd;
const value = ref(localTime(original));
const edited = ref(false);
watch(
  value,
  () => {
    edited.value = true;
  },
  { flush: "sync" },
);
// The minute picker hides seconds. Preserve exact instants at both inclusive limits.
const end = computed(() => {
  const earliest = Math.max(props.since, props.latest ?? props.start);
  // A stale proposal must stay visibly invalid until the user chooses again.
  if (
    value.value === localTime(original) &&
    (!edited.value || original >= earliest)
  )
    return original;
  if (value.value === localTime(earliest)) return earliest;
  return new Date(value.value).getTime();
});
const opened = Date.now();
watch(end, (chosen) => {
  if (Number.isFinite(chosen) && localTime(chosen) === value.value)
    emit("edit", chosen);
});
const now = ref(props.timeline.observedAt);
let interval: ReturnType<typeof setInterval>;
onMounted(() => {
  input.value?.focus();
  const initial = now.value;
  interval = setInterval(() => {
    now.value = initial + Date.now() - opened;
  }, 1000);
});
onUnmounted(() => clearInterval(interval));
const duration = computed(() => {
  const chosen = end.value;
  if (chosen < (props.latest ?? props.start)) return;
  if (!Number.isFinite(chosen) || localTime(chosen) !== value.value) return;
  return finishDuration(
    props.start,
    props.timeline.boundaries,
    chosen,
    Math.max(now.value, props.timeline.observedAt),
  );
});
function submit() {
  if (duration.value !== undefined && !props.disabled && !props.blocked)
    emit("confirm", end.value);
}
</script>
<template>
  <form
    @submit.prevent="submit"
    @keydown.esc.prevent="(!rejected || !disabled) && emit('discard')"
    novalidate
  >
    <header>
      <h2>{{ t("evening", { number }) }}</h2>
      <span role="status">{{
        t(rejected ? "finishRejected" : changed ? "finishChanged" : "endDraft")
      }}</span>
    </header>
    <SessionTimes
      :started-at="start"
      :ended-at="duration === undefined ? undefined : end"
      :boundaries="timeline.boundaries"
      :played-ms="duration"
    />
    <label
      >{{ t("editEnd") }}
      <input
        ref="input"
        type="datetime-local"
        v-model="value"
        :aria-invalid="duration === undefined"
        required
      />
    </label>
    <p v-if="duration === undefined" role="alert">{{ t("invalidEnd") }}</p>
    <footer>
      <button
        type="button"
        :disabled="rejected && disabled"
        @click="emit('discard')"
      >
        {{ t(rejected ? "discardEnd" : "cancelEnd") }}
      </button>
      <button
        type="submit"
        :disabled="disabled || blocked || duration === undefined"
      >
        {{ t(rejected ? "retryEnd" : "confirmEnd") }}
      </button>
    </footer>
  </form>
</template>
<style scoped lang="scss">
form {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-md);
  width: 100%;
}
header,
footer {
  display: flex;
  align-items: center;
  gap: var(--space-sm) var(--space-md);
  flex-wrap: wrap;
}
h2 {
  color: var(--color-primary);
  font: var(--font-message);
  margin: 0;
}
span {
  color: var(--color-warning);
}
p {
  margin: 0;
  color: var(--color-error);
}
label {
  display: grid;
  gap: var(--space-xs);
  font: var(--font-label);
  color: var(--color-primary);
}
input {
  box-sizing: border-box;
  min-width: 0;
  width: min(100%, 19rem);
  font: var(--font-control);
  color: var(--color-text);
  background: var(--color-background);
  border: var(--panel-border);
  padding: var(--space-sm);
  border-radius: var(--radius-control);
  min-height: 44px;
}
footer {
  justify-content: flex-start;
}
button {
  padding: var(--space-sm) var(--space-md);
  min-height: 44px;
  border: var(--panel-border);
}
button[type="submit"] {
  background: var(--color-primary);
  color: var(--color-background);
}
button[type="submit"]:enabled:hover {
  background: var(--color-text);
}
@media (max-width: 26rem) {
  button {
    width: 100%;
  }
}
</style>
