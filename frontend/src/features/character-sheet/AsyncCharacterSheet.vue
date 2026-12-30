<script setup lang="ts">
import { useI18n } from "vue-i18n";
import CharacterSheet from "./CharacterSheet.vue";
import ConnectionStatus from "./ConnectionStatus.vue";
import { useCharacterSheet } from "@/features/character-sheet/composables/useCharacterSheet";
const props = defineProps<{ covered?: boolean }>();
const {
  character,
  loadedAt,
  problem,
  isLoading,
  retry,
  editable,
  writable,
  edits,
  act,
  saved,
  savedAt,
  failed,
  pending,
  equipmentEdit,
  equipmentEditable,
  equipmentWritable,
  equipmentSaved,
  equip,
  provisional,
} = useCharacterSheet(() => props.covered);
const { t, locale } = useI18n();
</script>

<template>
  <component
    v-if="!covered && (!character || problem)"
    :is="character ? 'aside' : 'main'"
    class="request-state"
  >
    <p v-if="problem && (character || !isLoading)" role="alert">
      {{ t(problem) }}
      <span v-if="!pending && loadedAt && problem === 'network'">{{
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
  <ConnectionStatus
    v-if="!covered && character && loadedAt"
    :loaded-at="loadedAt"
    :pending="pending"
    :saved-at="savedAt"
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
  <p v-if="!covered && character && failed" class="request-state" role="alert">
    {{ t("storageFailed") }}
  </p>
  <KeepAlive v-if="problem !== 'missing'">
    <CharacterSheet
      v-if="!covered && character"
      :character="character"
      :edits="edits"
      :editable="editable && !failed"
      :writable="writable && !failed"
      :saved="saved"
      :equipment-edit="equipmentEdit"
      :equipment-editable="equipmentEditable"
      :equipment-writable="equipmentWritable"
      :equipment-saved="equipmentSaved"
      :provisional="provisional"
      @equip="equip"
      @count="act"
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
