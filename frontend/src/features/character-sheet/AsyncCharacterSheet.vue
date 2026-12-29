<script setup lang="ts">
import { useI18n } from "vue-i18n";
import PlaySession from "./PlaySession.vue";
import CharacterSheet from "./CharacterSheet.vue";
import ConnectionStatus from "./ConnectionStatus.vue";
import { useCharacterSheet } from "@/features/character-sheet/composables/useCharacterSheet";
const props = defineProps<{ covered?: boolean }>();
const {
  play,
  saveState,
  savedAction,
  confirmPlay,
  finishing,
  editFinish,
  acceptRecordedFinish,
  prepareFinish,
  discardChange,
  pending,
  character,
  loadedAt,
  problem,
  isLoading,
  retry,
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
      <span v-if="loadedAt && problem === 'network' && !pending">{{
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
    :pending="pending"
    :saved-at="savedAction ? undefined : play?.timing?.since"
    :loaded-at="loadedAt"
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
    <CharacterSheet v-if="!covered && character" :character="character">
      <PlaySession
        v-if="play"
        :number="play.number"
        :finished="play.finished"
        :finish-result="play.finishResult"
        @edit="editFinish"
        @accept="acceptRecordedFinish"
        :draft="finishing"
        :pending-end="play.pendingEnd"
        @prepare="prepareFinish"
        @discard="discardChange"
        :timing="savedAction ? undefined : play.timing"
        :saved-action="savedAction"
        :loaded-at="loadedAt"
        :disabled="isLoading || !!problem"
        :state="saveState"
        @confirm="confirmPlay"
      />
    </CharacterSheet>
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
