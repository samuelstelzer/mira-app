<script setup lang="ts">
import { computed } from "vue";
const props = defineProps<{
  language: "de" | "en";
  count: number;
  faces: 4 | 6 | 8 | 10 | 12 | 20 | 100;
  modifier: number;
}>();
const paths = {
  "4": "M12 2 22.5 21H1.5Z M12 2v12L1.5 21 M12 14l10.5 7",
  "6": "M12 1.5 22 7v10l-10 5.5L2 17V7Z M2 7l10 5.5L22 7 M12 12.5v10",
  "8": "M12 1.3 22 12 12 22.7 2 12Z M12 1.3 10 13.5 12 22.7 M2 12l8 1.5L22 12",
  "10": "M12 1.5 22 9 20 16 12 22.5 4 16 2 9Z M12 1.5 7 12 12 15 17 12Z M2 9l5 3-3 4m18-7-5 3 3 4M12 15v7.5",
  "12": "M12 1.2 18.4 3.2 22.3 8.7 22.3 15.3 18.4 20.8 12 22.8 5.6 20.8 1.7 15.3 1.7 8.7 5.6 3.2Z M12 5.5 18.2 10 15.8 17.3 8.2 17.3 5.8 10Z M12 1.2v4.3 M18.2 10l4.1-1.3 M15.8 17.3l2.6 3.5 M8.2 17.3l-2.6 3.5 M5.8 10 1.7 8.7",
  "20": "M12 1.4 22 6.8v10.4l-10 5.4-10-5.4V6.8Z M12 5.8 5.2 16.4H18.8Z M2 6.8l10-1v-4.4 M12 5.8l10 1-3.2 9.6 3.2.8 M18.8 16.4 12 22.6 5.2 16.4 2 17.2 M5.2 16.4 2 6.8",
};
const formula = computed(() => {
  const { count, faces, language, modifier } = props;
  const dice = count + (language === "de" ? "W" : "d") + faces;
  return modifier === 0
    ? dice
    : dice + (modifier > 0 ? " + " : " − ") + Math.abs(modifier);
});
</script>
<template>
  <span class="formula">
    <svg
      aria-hidden="true"
      :viewBox="faces === 100 ? '0 0 46 24' : '0 0 24 24'"
      fill="none"
      stroke="currentColor"
      stroke-width="1.6"
      stroke-linejoin="round"
      stroke-linecap="round"
    >
      <path :d="paths[faces === 100 ? 10 : faces]" />
      <path
        v-if="faces === 100"
        transform="translate(22 0)"
        :d="paths[10]"
      /></svg
    >{{ formula }}</span
  >
</template>
<style scoped lang="scss">
.formula {
  display: inline-flex;
  align-items: center;
  gap: 0.32em;
  font: 600 var(--reading-size)/1.4 var(--font-ui);
  font-variant-numeric: tabular-nums;
  color: var(--color-formula);
  overflow-wrap: anywhere;
  max-width: 100%;
  vertical-align: middle;
}
svg {
  height: 1.24em;
  flex: none;
}
</style>
