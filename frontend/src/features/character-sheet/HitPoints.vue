<script setup lang="ts">
defineProps<{ current: number | null; maximum: number }>();
</script>

<template>
  <section>
    <span>Trefferpunkte</span>
    <strong>{{ current ?? "Unbekannt" }} / {{ maximum }}</strong>
    <progress
      v-if="current !== null"
      aria-label="Trefferpunkte"
      :value="current"
      :max="maximum"
    />
    <span v-if="current !== null && 2 * current < maximum" class="bloodied">
      Bloodied
    </span>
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
.bloodied {
  grid-column: 1 / -1;
  justify-self: start;
  border: 1px solid currentColor;
  padding: 0.2rem 0.6rem;
  font-weight: bold;
}
</style>
