<script setup lang="ts">
import { inject, ref, watch } from "vue";
import { refreshKey } from "./refreshKey";

const props = defineProps<{ value: string | number | boolean }>();
const refresh = inject(refreshKey, undefined);
const changed = ref(false);
if (refresh) {
  watch(
    [refresh.snapshot, refresh.locale, () => props.value],
    ([snapshot, locale, value], [previous, language, oldValue], onCleanup) => {
      changed.value =
        snapshot !== previous && locale === language && value !== oldValue;
      if (!changed.value) return;
      const timer = setTimeout(() => {
        changed.value = false;
      }, 2000);
      onCleanup(() => clearTimeout(timer));
    },
    // Compare the values only after the new props have reached the visible rows.
    { flush: "post" },
  );
}
</script>

<template>
  <mark v-if="changed"
    ><slot>{{ value }}</slot></mark
  >
  <slot v-else>{{ value }}</slot>
</template>

<style scoped lang="scss">
mark {
  color: var(--color-background);
  background: var(--color-primary);
  border-radius: 0.18em;
  outline: 1px solid var(--color-primary);
  text-decoration: underline;
  text-underline-offset: 0.08em;
}
</style>
