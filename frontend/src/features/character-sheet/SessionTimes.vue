<script setup lang="ts">
import { useI18n } from "vue-i18n";
const { t, locale } = useI18n();
defineProps<{
  startedAt: number;
  endedAt?: number;
  boundaries: number[];
  playedMs?: number;
}>();
function time(value: number) {
  return new Date(value).toLocaleString(locale.value, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}
</script>
<template>
  <dl>
    <div>
      <dt>{{ t("started") }}</dt>
      <dd>{{ time(startedAt) }}</dd>
    </div>
    <div v-if="endedAt !== undefined">
      <dt>{{ t("end") }}</dt>
      <dd>{{ time(endedAt) }}</dd>
    </div>
    <div>
      <dt>{{ t("breaks") }}</dt>
      <dd v-if="!boundaries.length">{{ t("noBreaks") }}</dd>
      <dd
        v-for="(at, index) in boundaries.filter((_, i) => i % 2 === 0)"
        :key="index"
      >
        {{ time(at) }} –
        {{
          boundaries[index * 2 + 1] !== undefined
            ? time(Number(boundaries[index * 2 + 1]))
            : t("openBreak")
        }}
      </dd>
    </div>
    <div v-if="playedMs !== undefined" aria-live="polite">
      <dt>{{ t("duration") }}</dt>
      <dd class="duration">
        {{
          t("hoursMinutes", {
            hours: Math.floor(playedMs / 3600000),
            minutes: String(Math.floor(playedMs / 60000) % 60).padStart(2, "0"),
          })
        }}
      </dd>
    </div>
  </dl>
</template>
<style scoped lang="scss">
dl {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-sm) var(--space-lg);
  margin: 0;
}
dt {
  font: var(--font-label);
  color: var(--color-primary);
}
dd {
  margin: 0;
  font-variant-numeric: tabular-nums;
}
.duration {
  font: var(--font-control);
}
</style>
