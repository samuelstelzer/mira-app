<script setup lang="ts">
import { useQuery } from "@pinia/colada";
import { inject } from "vue";
import { useI18n } from "vue-i18n";
import CharacterSheet from "./CharacterSheet.vue";
import { characterQuery } from "./characterQuery";
import { CharacterReadError, characterSourceKey } from "./characterSource";

const source = inject(characterSourceKey);
if (!source) throw new Error("CharacterSource wurde nicht bereitgestellt.");

const { data, error, isLoading, refetch } = useQuery(characterQuery(source));
const { t } = useI18n();

async function retry() {
  if (!isLoading.value) await refetch();
}
</script>

<template>
  <main v-if="isLoading || error">
    <p v-if="isLoading" role="status">{{ t("loading") }}</p>
    <p
      v-else-if="
        error instanceof CharacterReadError && error.reason === 'missing'
      "
      role="alert"
    >
      {{ t("missing") }}
    </p>
    <p v-else role="alert">{{ t("unavailable") }}</p>
    <button v-if="error" type="button" :disabled="isLoading" @click="retry">
      {{ t("retry") }}
    </button>
  </main>
  <CharacterSheet v-else-if="data" :character="data" />
</template>

<style scoped>
main {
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
