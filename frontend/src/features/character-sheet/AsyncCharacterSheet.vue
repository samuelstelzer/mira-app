<script setup lang="ts">
import { useI18n } from "vue-i18n";
import CharacterCorrection from "./CharacterCorrection.vue";
import { useCorrection } from "@/features/character-sheet/composables/useCorrection";
import PartialSheet from "./PartialSheet.vue";
import PlaySession from "./PlaySession.vue";
import CharacterSheet from "./CharacterSheet.vue";
import DamagePreview from "./DamagePreview.vue";
import { useDamageDraft } from "@/features/character-sheet/composables/useDamageDraft";
import ConnectionStatus from "./ConnectionStatus.vue";
import { useCharacterSheet } from "@/features/character-sheet/composables/useCharacterSheet";
const props = defineProps<{
  covered?: boolean;
  pending?: boolean;
  entryRefresh?: boolean;
}>();
const {
  inputs,
  play,
  saveState,
  savedAction,
  confirmPlay,
  finishing,
  editFinish,
  acceptRecordedFinish,
  prepareFinish,
  discardChange,
  pending: playPending,
  resourcePending,
  resourceBlocked,
  draftBlocked,
  slotActive,
  resourcePreviews,
  resourceAction,
  resourceFailed,
  character,
  loadedAt,
  problem,
  isLoading,
  retry,
  refreshAfterWrite,
  source,
} = useCharacterSheet(() => props.covered);
const correction = useCorrection(
  source,
  () => (props.covered ? undefined : inputs.value),
  () =>
    !!props.covered || isLoading.value || !!problem.value || !!props.pending,
  refreshAfterWrite,
);
const { t, locale } = useI18n();
const { draft, restoring, failed, reserve, update } = useDamageDraft(
  source,
  () => !props.covered && !!character.value && !("kind" in character.value),
);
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
        [
          draft ? t("draft") : "",
          correction.draft.value
            ? t(
                correction.draft.value.operation
                  ? "correctionPending"
                  : "correctionDraft",
              )
            : "",
        ]
          .filter(Boolean)
          .join(" · ") || t("noPending")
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
    :saved-at="
      savedAction || !play?.timing
        ? undefined
        : new Date(
            Math.max(
              play.timing.since.getTime(),
              play.timing.lastActivityAt.getTime(),
            ),
          )
    "
    :loaded-at="loadedAt"
    :pending="pending || playPending"
    :refreshing="isLoading"
    :has-draft="!!draft"
    :correction="
      correction.draft.value
        ? correction.draft.value.operation
          ? 'correctionPending'
          : 'correctionDraft'
        : undefined
    "
    :connection="
      problem === 'network'
        ? 'disconnected'
        : problem
          ? 'uncertain'
          : 'connected'
    "
    @refresh="retry"
  />
  <p v-if="!covered && character && resourceFailed" role="alert">
    {{ t("slotStorage") }}
  </p>
  <CharacterCorrection
    v-if="!covered && character && correction.enabled.value"
    :draft="correction.draft.value"
    :levels="correction.levels.value"
    @gain="correction.changeGain"
    @levels="correction.changeLevels"
    :training="correction.training.value"
    :proposed-training="correction.proposedTraining.value"
    @training="correction.changeTraining"
    :options="correction.options.value"
    :saved-origin="correction.savedOrigin.value"
    :advice="correction.advice.value"
    @origin="correction.editOrigin"
    :preview="correction.preview.value"
    :current="correction.current.value"
    :current-armor="correction.currentArmor.value"
    :armor-issue="correction.armorIssue.value"
    @armor="correction.editArmor"
    :status="correction.status.value"
    :locked="correction.locked.value"
    :complete="!('kind' in character)"
    :blocked="isLoading || !!problem || pending"
    :stale="correction.stale.value"
    :can-submit="correction.canSubmit.value"
    @begin="correction.begin"
    @edit="correction.edit"
    @review="correction.review"
    @discard="correction.discard"
    @submit="correction.submit()"
    @retry="retry"
  />
  <KeepAlive v-if="problem !== 'missing'">
    <PartialSheet
      v-if="!covered && character && 'kind' in character"
      :sheet="character"
    />
    <CharacterSheet
      v-else-if="!covered && character && 'spells' in character"
      :character="character"
      :play-active="slotActive && play?.timing?.status === 'active'"
      :slot-active="slotActive"
      :resource-blocked="resourceBlocked"
      :draft-blocked="draftBlocked"
      :previews="resourcePreviews"
      @resource-action="resourceAction"
    >
      <template #damage>
        <DamagePreview
          v-if="character && !covered && 'spells' in character"
          :basis="{
            current: character.currentHitPoints,
            temporary: character.temporaryHitPoints,
            maximum: character.maxHitPoints,
          }"
          :draft="draft"
          :failed="failed"
          :locked="!!problem || restoring"
          @reserve="reserve"
          @update="update"
        />
      </template>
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
        :disabled="isLoading || !!problem || resourcePending"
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
