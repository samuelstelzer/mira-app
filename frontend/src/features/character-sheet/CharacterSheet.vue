<script setup lang="ts">
import { useI18n } from "vue-i18n";
import type { Character } from "./characterSource";
import HitPoints from "./HitPoints.vue";

defineProps<{ character: Character }>();
const { t } = useI18n();

const portrait = new URL(
  "../../../../examples/mondwacht/bilder/mira.png",
  import.meta.url,
).href;
const journey = new URL(
  "../../../../examples/mondwacht/bilder/reise.png",
  import.meta.url,
).href;
</script>

<template>
  <main>
    <div class="sheet">
      <header>
        <img
          class="portrait"
          :src="portrait"
          :alt="t('portrait', { name: character.name })"
        />
        <div>
          <p>{{ t("level", { level: character.level }) }}</p>
          <h1>{{ character.name }}</h1>
        </div>
      </header>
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

header,
.journey,
.health {
  border: var(--panel-border);
  border-radius: var(--radius-panel);
  box-shadow: var(--shadow-panel);
}

header {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: clamp(1rem, 2vw, 1.6rem);
  align-items: center;
  align-content: end;
  box-sizing: border-box;
  min-height: clamp(17rem, 34vw, 25rem);
  padding: var(--space-xl) clamp(1.2rem, 3vw, 2.5rem) 4rem;
  background:
    linear-gradient(0deg, var(--color-shade) 12%, transparent 92%),
    var(--color-surface) url("../../../../examples/mondwacht/bilder/tal.png")
      center / cover;
}

.portrait {
  width: clamp(4rem, 14vw, 7rem);
  aspect-ratio: 1;
  border: 2px solid var(--color-primary);
  outline: 1px solid var(--color-primary);
  outline-offset: 4px;
  border-radius: 50%;
  object-fit: cover;
  object-position: center 35%;
}

h1 {
  margin: var(--space-xs) 0 0;
  overflow-wrap: anywhere;
  font: var(--font-title);
  letter-spacing: var(--tracking-title);
  text-wrap: balance;
}

p,
.health :deep(span:first-child) {
  margin: 0;
  color: var(--color-primary);
  font: var(--font-label);
  text-transform: uppercase;
  letter-spacing: var(--tracking-label);
  overflow-wrap: anywhere;
}

.health {
  margin: -2rem clamp(0rem, 1vw, 1rem) 0;
  padding: clamp(var(--space-md), 3vw, var(--space-xl));
  background: var(--panel-background);
}

.journey {
  display: none;
}

@media (max-width: 30rem) {
  .health {
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-xs);
  }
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
