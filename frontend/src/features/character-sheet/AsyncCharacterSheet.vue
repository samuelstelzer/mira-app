<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import CharacterCorrection from "./CharacterCorrection.vue";
import { useCorrection } from "@/features/character-sheet/composables/useCorrection";
import PartialSheet from "./PartialSheet.vue";
import { InventoryList } from "@/features/inventory/ui";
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
  failed: inventoryFailed,
  pending: inventoryPending,
  equipmentGroups,
  equip,
  refreshAfterWrite,
  source,
} = useCharacterSheet(() => props.covered);
const blocked = computed(
  () =>
    !!props.covered ||
    isLoading.value ||
    !!problem.value ||
    !!props.pending ||
    !!inventoryPending.value,
);
const correction = useCorrection(
  source,
  () => (props.covered ? undefined : inputs.value),
  () => blocked.value,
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
      <span
        v-if="
          loadedAt && !pending && !inventoryPending && problem === 'network'
        "
        >{{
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
        }}</span
      >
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
    :pending="Number(!!pending) + inventoryPending"
    :saved-at="savedAt"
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
  <p
    v-if="!covered && character && inventoryFailed"
    class="request-state"
    role="alert"
  >
    {{ t("storageFailed") }}
  </p>
  <p
    v-if="!covered && character && inventoryPending && correction.enabled.value"
    class="request-state"
    role="status"
  >
    {{ t("inventoryWaiting") }}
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
    :blocked="blocked"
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
      :provisional-armor="
        equipmentGroups.some((group) => group.armor && group.provisional)
      "
      :provisional-speed="
        equipmentGroups.some((group) => !group.armor && group.provisional)
      "
    >
      <InventoryList
        class="inventory"
        :visible="true"
        :items="character.inventory"
        :options="character.itemOptions"
        :edits="edits"
        :editable="editable && !inventoryFailed"
        :writable="writable && !inventoryFailed"
        :saved="saved"
        :equipment-groups="equipmentGroups"
        @equip="equip"
        @count="act"
      />
    </PartialSheet>
    <CharacterSheet
      v-else-if="!covered && character && 'spells' in character"
      :character="character"
      :edits="edits"
      :editable="editable && !inventoryFailed"
      :writable="writable && !inventoryFailed"
      :saved="saved"
      :equipment-groups="equipmentGroups"
      @equip="equip"
      @count="act"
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
    </CharacterSheet>
  </KeepAlive>
</template>

<style scoped lang="scss">
.inventory {
  max-width: 38rem;
  margin: var(--space-lg) auto;
}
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
