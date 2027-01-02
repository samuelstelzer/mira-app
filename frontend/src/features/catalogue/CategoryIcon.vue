<script setup lang="ts">
import type { Kind } from "./categoryOptions";
defineProps<{ kind?: Kind; compact?: boolean }>();
const paths = {
  spell:
    "M8 11Q16 8 24 14Q32 8 40 11V36Q32 33 24 39Q16 33 8 36Z M24 14V39 M4 15V40Q15 37 24 42 33 37 44 40V15 M12 18 19 20 M12 23 19 25 M12 28 17 29 M33 16Q34 22 39 23 34 24 33 30 32 24 27 23 32 22 33 16Z M20 6H28 M24 2V10",
  equipment:
    "M17 6H31V12H17Z M20 12V19C1 27 10 44 24 44S47 27 28 19V12 M18 16H30 M12 30Q17 27 24 30T36 30 M17 33Q17 37 21 38 M37 4Q38 10 43 11 38 12 37 18 36 12 31 11 36 10 37 4Z M9 15V21 M6 18H12",
  creature:
    "M12 20Q3 16 5 5Q9 12 19 12 M36 20Q45 16 43 5Q39 12 29 12 M24 4 32 15 37 20 34 31 30 34 29 41 24 45 19 41 18 34 14 31 11 20 16 15Z M15 21 21 24 18 26Z M33 21 27 24 30 26Z M24 14V29 M20 38 22 36 M28 38 26 36 M12 23 5 20 10 30 16 33 M36 23 43 20 38 30 32 33",
  class:
    "M24 5Q32 10 41 11L39 26Q36 38 24 44 12 38 9 26L7 11Q16 10 24 5Z M24 11 28 17 26 28 22 28 20 17Z M17 27Q24 30 31 27 M24 29V36 M22 36H26 M12 15 14 25 M36 15 34 25",
  all: "M6 6H20V20H6Z M28 6H42V20H28Z M6 28H20V42H6Z M28 28H42V42H28Z",
};
</script>
<template>
  <svg
    :class="[kind, { compact }]"
    width="44"
    height="44"
    aria-hidden="true"
    viewBox="0 0 48 48"
    fill="none"
    stroke="currentColor"
    stroke-width="1.85"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <path :d="paths[kind ?? 'all']" />
  </svg>
</template>
<style scoped lang="scss">
.compact {
  height: 1.5rem;
  width: 1.5rem;
  stroke-width: 2.6;
}
svg {
  flex: none;
  color: var(--color-primary);
}
.spell {
  color: var(--color-formula);
}
.creature {
  color: var(--color-error);
}
.class {
  color: var(--color-accent);
}
</style>
