<script setup lang="ts">
import type { Character } from "./characterSource";
import HitPoints from "./HitPoints.vue";

defineProps<{ character: Character }>();
</script>

<template>
  <main>
    <h1>{{ character.name }}</h1>
    <p>Stufe {{ character.level }}</p>
    <HitPoints
      :current="character.currentHitPoints"
      :maximum="character.maxHitPoints"
    />
  </main>
</template>

<style scoped>
main {
  padding: clamp(1.25rem, 6vw, 4rem);
  border-top: 2px solid #d5b370;
}

h1 {
  margin: 0;
  overflow-wrap: anywhere;
  font-size: clamp(2rem, 6vw, 4rem);
  font-weight: normal;
}

p {
  margin: 0.6rem 0 0;
  color: #8edace;
  font-size: 1.25rem;
}
</style>
