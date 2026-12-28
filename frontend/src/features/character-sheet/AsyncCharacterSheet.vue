<script setup lang="ts">
import { useI18n } from "vue-i18n";
import CharacterSheet from "./CharacterSheet.vue";
import type { SheetPageViewModel } from "./sheetPageViewModel";
const page = defineModel<SheetPageViewModel>("page", { default: "overview" });
import { useCharacterSheet } from "@/features/character-sheet/composables/useCharacterSheet";
const { character, error, invalid, isLoading, retry } = useCharacterSheet();
const { t } = useI18n();
</script>

<template>
  <component
    v-if="isLoading || error || character === null"
    :is="character ? 'aside' : 'main'"
    class="request-state"
  >
    <p v-if="isLoading" role="status">
      {{ t(character ? "refreshing" : "loading") }}
    </p>
    <p v-else-if="character === null && !error" role="alert">
      {{ t("missing") }}
    </p>
    <p v-else role="alert">
      {{ t(character ? "stale" : invalid ? "invalid" : "unavailable") }}
    </p>
    <button
      v-if="error || character === null"
      type="button"
      :disabled="isLoading"
      @click="retry"
    >
      {{ t("retry") }}
    </button>
  </component>
  <CharacterSheet v-if="character" v-model:page="page" :character="character" />
</template>

<style scoped lang="scss">
.request-state {
  padding: clamp(1.25rem, 6vw, 4rem);
  text-align: center;
  font: var(--font-message);
}

[role="alert"] {
  color: var(--color-error);
}

button {
  padding: var(--space-sm) 1.25rem;
  font: inherit;
  border: 1px solid currentColor;
  color: inherit;
}

button:disabled {
  cursor: wait;
}
</style>
