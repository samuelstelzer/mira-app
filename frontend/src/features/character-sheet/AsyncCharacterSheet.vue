<script setup lang="ts">
import { useI18n } from "vue-i18n";
import PartialSheet from "./PartialSheet.vue";
import CharacterSheet from "./CharacterSheet.vue";
import ConnectionStatus from "./ConnectionStatus.vue";
import { useCharacterSheet } from "@/features/character-sheet/composables/useCharacterSheet";
const props = defineProps<{
  covered?: boolean;
  pending?: boolean;
  entryRefresh?: boolean;
}>();
const { character, loadedAt, problem, isLoading, retry } = useCharacterSheet(
  () => props.covered,
);
const { t, locale } = useI18n();
</script>

<template>
  <component
    v-if="!covered && (!character || problem)"
    :is="character || entryRefresh ? 'aside' : 'main'"
    class="request-state"
  >
    <p v-if="problem && (character || !isLoading)" role="alert">
      {{ t(problem) }}
      <span v-if="loadedAt && !pending && problem === 'network'">{{
        t("noPending")
      }}</span>
      <span v-if="loadedAt">
        {{ t("stale") }}
        <time :datetime="loadedAt.toISOString()">{{
          loadedAt.toLocaleString(locale, {
            dateStyle: "medium",
            timeStyle: "medium",
          })
        }}</time>
      </span>
    </p>
    <p v-if="isLoading && !character" role="status">
      {{ t("loading") }}
    </p>
    <button v-if="problem" type="button" :disabled="isLoading" @click="retry">
      {{ t("retry") }}
    </button>
  </component>
  <p
    v-if="!covered && character && pending"
    role="status"
    class="request-state"
  >
    {{ t("unconfirmedSave") }}
  </p>
  <ConnectionStatus
    v-if="!covered && character && loadedAt"
    :loaded-at="loadedAt"
    :pending="pending"
    :refreshing="isLoading"
    :connection="
      problem === 'network'
        ? 'disconnected'
        : problem
          ? 'uncertain'
          : 'connected'
    "
    @refresh="retry"
  />
  <KeepAlive v-if="problem !== 'missing'">
    <PartialSheet
      v-if="!covered && character && 'kind' in character"
      :sheet="character"
    />
    <CharacterSheet
      v-else-if="!covered && character && 'spells' in character"
      :character="character"
    />
  </KeepAlive>
</template>

<style scoped lang="scss">
.request-state {
  display: grid;
  justify-items: center;
  gap: var(--space-md);
  padding: var(--space-lg) var(--page-gutter);
  text-align: center;
  font: var(--font-message);
}

p {
  margin: 0;
}

[role="alert"] {
  color: var(--color-error);
}

span {
  display: block;
  margin-top: var(--space-xs);
  color: var(--color-text);
  font: var(--font-control);
}

time {
  white-space: nowrap;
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
