<script setup lang="ts">
import { inject } from "vue";
import { mastheadTarget } from "@/shared/mastheadTarget";
import { useI18n } from "vue-i18n";
import CharacterSheet from "./CharacterSheet.vue";
import DamagePreview from "./DamagePreview.vue";
import { useDamageDraft } from "@/features/character-sheet/composables/useDamageDraft";
import ConnectionStatus from "./ConnectionStatus.vue";
import { useCharacterSheet } from "@/features/character-sheet/composables/useCharacterSheet";
const masthead = inject(mastheadTarget, null);
const props = defineProps<{ covered?: boolean; hideConnection?: boolean }>();
const { character, loadedAt, problem, isLoading, retry, source } =
  useCharacterSheet(() => props.covered);
const { t, locale } = useI18n();
const { draft, restoring, failed, reserve, update } = useDamageDraft(
  source,
  () => !props.covered && !!character.value,
);
</script>

<template>
  <component
    v-if="!covered && (!character || problem)"
    :is="character ? 'aside' : 'main'"
    class="request-state"
  >
    <p v-if="problem && (character || !isLoading)" role="alert">
      {{ t(problem) }}
      <span v-if="loadedAt && problem === 'network'">{{
        t(draft ? "draft" : "noPending")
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
  <Teleport
    v-if="!covered && !hideConnection && character && loadedAt"
    :to="masthead ?? 'body'"
    :disabled="!masthead"
  >
    <ConnectionStatus
      :loaded-at="loadedAt"
      :refreshing="isLoading"
      :has-draft="!!draft"
      :connection="
        problem === 'network'
          ? 'disconnected'
          : problem
            ? 'uncertain'
            : 'connected'
      "
      @refresh="retry"
    />
  </Teleport>
  <KeepAlive v-if="problem !== 'missing'">
    <CharacterSheet v-if="!covered && character" :character="character">
      <template #damage>
        <DamagePreview
          v-if="character && !covered"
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
