<script setup lang="ts">
defineProps<{ shape: "voice" | "hand" | "pouch" }>();
</script>
<template>
  <svg
    :class="shape"
    width="24"
    height="24"
    viewBox="0 0 24 24"
    aria-hidden="true"
    fill="none"
    stroke="currentColor"
    stroke-width="1.6"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <template v-if="shape === 'voice'">
      <path
        d="M4.6 22 C4.9 17.1 1.3 15.1 1.3 10.3 A6.9 6.9 0 0 1 14 6.6 L16 8.6 L14.1 9.7 L14.4 11.5 L12.2 13.1 L14.8 13.8 L15 14.8 C15.3 16.5 14.6 17.3 13 17.7 L9.8 18.5 L10.4 21.7"
      />
      <path d="M9.1 9.6 q1.2 0.2 2.1 -0.7" />
      <path
        d="M18.5 9.8 a3.6 3.6 0 0 1 1.1 4.3 M20.2 6.6 a7.3 7.3 0 0 1 2.2 8.7"
      />
    </template>
    <template v-else-if="shape === 'hand'">
      <path
        d="M8.2 12.1 5.1 5.3a1.3 1.3 0 0 1 2.4-1l3 6.3-1.6-8a1.28 1.28 0 0 1 2.5-.5l1.8 8 .1-7.5a1.25 1.25 0 0 1 2.5 0l.1 8.4 1.8-5.3a1.3 1.3 0 0 1 2.5.8l-1.4 5.2c-.6 2.5.4 4.9-2 7.4l-.3 2.6H9.4l-.3-2.2-6-5.7a1.5 1.5 0 0 1 2-2.2l3.3 2.1z"
      />
      <path fill="none" d="M8.4 13.7q3.5-1.9 5.4 1.8" />
    </template>
    <template v-else>
      <path
        d="m9 7-2.2-4Q9 2 11 3t3.4 0l3-.2L15 7m-6 1C6.5 10 3.5 14 4 17.5c.6 4.8 15.4 4.8 16 0 .4-3.5-2.5-7.5-5-9z"
      />
      <path fill="none" d="M8 7.5h8l4 2.5m-6-2 2 4m-6 3.5h4M12 13.5v4" />
    </template>
  </svg>
</template>
<style scoped lang="scss">
svg {
  display: block;
  flex: none;
}
.voice {
  color: var(--color-accent);
}
.hand,
.pouch {
  fill: color-mix(in srgb, currentColor 16%, transparent);
}
.hand {
  color: light-dark(#50468b, #b5bcfa);
}
.pouch {
  color: var(--color-primary);
}
</style>
