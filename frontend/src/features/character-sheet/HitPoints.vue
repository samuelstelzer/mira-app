<script setup lang="ts">
defineProps<{ current: number | null; maximum: number }>();
</script>

<template>
  <section v-if="current !== null">
    <span>Trefferpunkte</span>
    <strong>{{ current }} / {{ maximum }}</strong>
    <progress aria-label="Trefferpunkte" :value="current" :max="maximum" />
  </section>
</template>

<style scoped>
section {
  display: grid;
  grid-template-columns: 1fr auto;
  align-items: baseline;
  gap: 0.75rem;
  margin-top: 1.5rem;
}
strong {
  font-variant-numeric: tabular-nums;
  font-size: 1.5rem;
}
progress {
  grid-column: 1 / -1;
  width: 100%;
  accent-color: #63d3be;
}
</style>
