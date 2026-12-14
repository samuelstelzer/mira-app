<script setup lang="ts">
import { useQuery } from "@pinia/colada";
import { inject } from "vue";
import CharacterSheet from "./CharacterSheet.vue";
import { characterQuery } from "./characterQuery";
import { characterSourceKey } from "./characterSource";

const source = inject(characterSourceKey);
if (!source) throw new Error("CharacterSource wurde nicht bereitgestellt.");

const { data, error, isLoading, refetch } = useQuery(characterQuery(source));

async function retry() {
  if (!isLoading.value) await refetch();
}
</script>

<template>
  <component
    v-if="isLoading || error || data === null"
    :is="data ? 'aside' : 'main'"
    class="request-state"
  >
    <p v-if="isLoading" role="status">
      {{
        data ? "Spielstand wird aktualisiert …" : "Spielstand wird geladen …"
      }}
    </p>
    <p v-else-if="data === null && !error" role="alert">
      Figur nicht gefunden.
    </p>
    <p v-else role="alert">
      {{
        data
          ? "Aktualisierung fehlgeschlagen. Du siehst den zuletzt geladenen Stand."
          : "Spielstand konnte nicht geladen werden."
      }}
    </p>
    <button
      v-if="error || data === null"
      type="button"
      :disabled="isLoading"
      @click="retry"
    >
      Erneut versuchen
    </button>
  </component>
  <CharacterSheet v-if="data" :character="data" />
</template>

<style scoped>
.request-state {
  padding: clamp(1.25rem, 6vw, 4rem);
  text-align: center;
  font-size: 1.25rem;
}

button {
  min-height: 44px;
  padding: 0.6rem 1.25rem;
  font: inherit;
  border: 1px solid currentColor;
  border-radius: 0.5rem;
  background: transparent;
  color: inherit;
  cursor: pointer;
}

button:focus-visible {
  outline: 3px solid currentColor;
  outline-offset: 4px;
}

button:disabled {
  opacity: 0.65;
  cursor: wait;
}
</style>
