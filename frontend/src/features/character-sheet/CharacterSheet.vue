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

<style scoped>
main {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1.5rem;
  max-width: 72rem;
  margin: auto;
  padding: clamp(1rem, 4vw, 3rem);
}

.sheet {
  display: grid;
  grid-template-rows: 1fr auto;
}

header,
.journey,
.health {
  border: 1px solid var(--rim);
  border-radius: 1.1rem;
}

header {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: clamp(1rem, 2vw, 1.6rem);
  align-items: center;
  align-content: end;
  box-sizing: border-box;
  min-height: clamp(17rem, 34vw, 25rem);
  padding: 2rem clamp(1.2rem, 3vw, 2.5rem) 4rem;
  background:
    linear-gradient(0deg, var(--shade) 12%, transparent 92%),
    var(--panel) url("../../../../examples/mondwacht/bilder/tal.png") center /
      cover;
}

.portrait {
  width: clamp(4rem, 14vw, 7rem);
  aspect-ratio: 1;
  border: 2px solid var(--gold);
  outline: 1px solid var(--gold);
  outline-offset: 4px;
  border-radius: 50%;
  object-fit: cover;
  object-position: center 35%;
}

h1 {
  margin: 0.4rem 0 0;
  overflow-wrap: anywhere;
  font-size: clamp(1.75rem, 4vw, 3.4rem);
  letter-spacing: -0.03em;
  line-height: 1.1;
  text-wrap: balance;
  font-weight: normal;
}

p,
.health :deep(span:first-child) {
  margin: 0;
  color: var(--gold);
  font:
    600 0.8rem / 1.4 "Segoe UI",
    sans-serif;
  text-transform: uppercase;
  letter-spacing: 0.12em;
  overflow-wrap: anywhere;
}

.health {
  margin: -2rem clamp(0rem, 1vw, 1rem) 0;
  padding: clamp(1rem, 3vw, 2rem);
  background: linear-gradient(120deg, var(--panel), var(--glow));
}

.health :deep(strong) {
  font-size: clamp(1.5rem, 3vw, 2.5rem);
  font-weight: normal;
}

.health :deep(progress) {
  accent-color: var(--accent);
}

.journey {
  display: none;
}

@media (max-width: 30rem) {
  .health {
    grid-template-columns: minmax(0, 1fr);
    gap: 0.4rem;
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
