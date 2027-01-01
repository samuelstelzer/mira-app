<script setup lang="ts">
defineProps<{ kind: "weightKg" | "costGoldPieces" }>();
const paths = {
  weightKg: "M4 20h16l-2-12H6z M15 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  costGoldPieces:
    "M2 7a7 3 0 1 0 14 0 7 3 0 1 0-14 0 M2 7v4c0 2 3 3 6 3 M16 7v2 M2 11v4c0 2 3 3 6 3 M22 15a6 6 0 1 1-12 0 6 6 0 1 1 12 0",
};
</script>
<template>
  <svg
    :class="kind"
    aria-hidden="true"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linejoin="round"
    stroke-linecap="round"
  >
    <path :d="paths[kind]" />
  </svg>
</template>
<style scoped lang="scss">
svg {
  width: 1.2rem;
  height: 1.2rem;
  flex: none;
  color: var(--color-primary);
}
.weightKg {
  color: var(--color-accent);
}
</style>
