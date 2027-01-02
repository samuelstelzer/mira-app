<script setup lang="ts">
import { inject, ref, watch } from "vue";
import { refreshKey } from "./refreshKey";

const props = defineProps<{
  value: string | number | boolean;
  directions?: { up: string; down: string };
}>();
const refresh = inject(refreshKey, undefined);
const changed = ref(false);
const direction = ref<"up" | "down">();
if (refresh) {
  watch(
    [refresh.snapshot, refresh.locale, () => props.value],
    ([snapshot, locale, value], [previous, language, oldValue], onCleanup) => {
      changed.value =
        snapshot !== previous && locale === language && value !== oldValue;
      if (!changed.value) return;
      direction.value =
        props.directions &&
        typeof value === "number" &&
        typeof oldValue === "number"
          ? value > oldValue
            ? "up"
            : "down"
          : undefined;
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
  <mark
    v-if="changed"
    :class="{ directional: directions }"
    :data-change="direction"
    ><slot>{{ value }}</slot
    ><span
      v-if="direction && directions"
      role="img"
      :aria-label="directions[direction]"
  /></mark>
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
.directional {
  position: relative;
  background: transparent;
  color: var(--color-primary);
  outline: none;
  text-decoration: none;
  span {
    position: absolute;
    top: 50%;
    left: calc(100% + 0.18em);
    width: 0.21em;
    height: 0.21em;
    border: solid currentColor;
    border-width: max(2px, 0.065em) max(2px, 0.065em) 0 0;
    transform: translateY(-28%) rotate(-45deg);
  }
  &[data-change="down"] span {
    transform: translateY(-72%) rotate(135deg);
  }
  @media (forced-colors: active) {
    outline: 1px solid CanvasText;
  }
}
</style>
