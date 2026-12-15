<script setup lang="ts">
import journey from "@mondwacht/reise.png";
import { useI18n } from "vue-i18n";
import CharacterHeader from "./CharacterHeader.vue";
import type { Character } from "./characterSource";
import HitPoints from "./HitPoints.vue";

defineProps<{ character: Character }>();
const { t } = useI18n();
</script>

<template>
  <main>
    <div class="sheet">
      <CharacterHeader
        class="identity"
        :name="character.name"
        :level="character.level"
      />
      <HitPoints
        class="health"
        :current="character.currentHitPoints"
        :maximum="character.maxHitPoints"
      />
    </div>
    <img
      class="journey"
      :src="journey"
      :alt="t('journey', { name: character.name })"
    />
  </main>
</template>

<style scoped lang="scss">
main {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-lg);
  max-width: var(--page-width);
  margin: auto;
  padding: var(--page-gutter);
}

.sheet {
  display: grid;
  grid-template-rows: 1fr auto;
}

.identity,
.journey,
.health {
  border: var(--panel-border);
  border-radius: var(--radius-panel);
  box-shadow: var(--shadow-panel);
}

.health {
  margin: -2rem clamp(0rem, 1vw, 1rem) 0;
}

.journey {
  display: none;
}

@media (min-width: 55rem) {
  main {
    grid-template-columns: minmax(0, 1.7fr) minmax(0, 1fr);
  }
  .journey {
    display: block;
    width: 100%;
    height: 100%;
    min-height: 0;
    object-fit: cover;
    object-position: center top;
    box-sizing: border-box;
  }
}
</style>
