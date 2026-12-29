<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { computed, nextTick, provide, ref, watch } from "vue";
import MovementDetail from "./MovementDetail.vue";
import type { MovementViewModel } from "./movementViewModel";
import { useMovementHistory } from "./useMovementHistory";
import RefreshValue from "@/shared/RefreshValue.vue";
import { refreshKey } from "@/shared/refreshKey";
import { SpellList } from "@/features/spells/ui";
import type { SpellRowViewModel } from "@/features/spells";
import CharacterHeader from "./CharacterHeader.vue";
import CompactIdentity from "./CompactIdentity.vue";
import type { CharacterSheetViewModel } from "@/features/character-sheet/overview/characterSheetViewModel";
import CombatStats from "./CombatStats.vue";
import AbilityScores from "./AbilityScores.vue";

const props = defineProps<{
  character: CharacterSheetViewModel & {
    spells: SpellRowViewModel[];
    movement: MovementViewModel;
    reference?: string;
  };
  initialDetail?: string;
}>();
const emit = defineEmits<{
  navigate: [detail?: string];
  traverse: [event: PopStateEvent];
}>();
const stats = ref<InstanceType<typeof CombatStats>>();
const panel = ref<InstanceType<typeof MovementDetail>>();
const speedLink = computed(() =>
  props.character.reference
    ? "/#character=" + props.character.reference + "&detail=walking"
    : "#walking",
);
const {
  detail,
  open,
  back: closeDetail,
} = useMovementHistory(
  props.initialDetail,
  (current, previous) => {
    emit("navigate", current);
    if (current) panel.value?.focus(previous);
    else stats.value?.focusSpeed();
  },
  (event) => emit("traverse", event),
);
const { t, locale } = useI18n();
provide(refreshKey, { snapshot: () => props.character, locale });
const showSpells = ref(false);
watch(detail, (destination) => {
  // Forward can revisit an explanation after opening the spell list.
  if (destination) showSpells.value = false;
});
const entry = ref<HTMLButtonElement>();
const back = ref<HTMLButtonElement>();
async function switchView(open: boolean) {
  showSpells.value = open;
  await nextTick();
  (open ? back : entry).value?.focus();
}
watch(
  () => props.character.spells.length,
  (count) => {
    if (!count) showSpells.value = false;
  },
);
</script>

<template>
  <main :class="{ 'spell-page': showSpells, 'with-detail': detail }">
    <div v-if="!showSpells" class="sheet">
      <CharacterHeader
        class="identity"
        :portrait-url="character.portraitUrl"
        :name="character.name"
        :level="character.level"
        :max-hit-points="character.maxHitPoints"
      />
      <CombatStats
        ref="stats"
        :speed-link="speedLink"
        @explain="open('walking', $event)"
        class="stats"
        :armor-class="character.armorClass"
        :initiative-bonus="character.initiativeBonus"
        :speed-feet="character.speedFeet"
      />
      <AbilityScores class="abilities" :abilities="character.abilities" />
      <button
        v-if="character.spells.length"
        ref="entry"
        type="button"
        class="spell-entry"
        :disabled="!!detail"
        @click="switchView(true)"
      >
        <svg
          width="26"
          height="26"
          viewBox="0 0 32 32"
          fill="none"
          stroke="currentColor"
          stroke-width="1.6"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path
            d="M16 2 19 13 30 16 19 19 16 30 13 19 2 16 13 13Z M24 3V11 M20 7H28 M6 21V29 M2 25H10"
          />
        </svg>
        {{ t("spells") }}
        <span><RefreshValue :value="character.spells.length" /></span>
        <svg
          width="20"
          height="20"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          stroke-width="1.6"
          aria-hidden="true"
        >
          <path d="m7 4 6 6-6 6" />
        </svg>
      </button>
    </div>
    <MovementDetail
      v-if="detail"
      class="detail"
      ref="panel"
      :key="detail"
      :detail="detail"
      :movement="character.movement"
      :speed-feet="character.speedFeet"
      :speed-link="speedLink"
      @open="open"
      @back="closeDetail"
    />
    <img
      class="journey"
      v-if="!showSpells && character.illustrationUrl"
      :src="character.illustrationUrl"
      :alt="t('journey', { name: character.name })"
    />
    <nav v-if="showSpells">
      <button type="button" ref="back" @click="switchView(false)">
        <svg
          width="18"
          height="18"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          aria-hidden="true"
        >
          <path d="M18 10H2m7-7-7 7 7 7" />
        </svg>
        {{ t("overview") }}
      </button>
      <CompactIdentity
        :name="character.name"
        :level="character.level"
        :portrait-url="character.portraitUrl"
      />
    </nav>
    <SpellList
      v-if="character.spells.length"
      :visible="showSpells"
      :spells="character.spells"
    />
  </main>
</template>

<style scoped lang="scss">
main {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-lg);
  max-width: var(--page-width);
  margin: auto;
  padding: var(--page-gutter);
}

.sheet {
  display: grid;
  grid-template-rows: 1fr auto auto;
  grid-template-columns: minmax(0, 1fr);
}
.spell-entry,
nav,
nav button {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
}
.spell-entry {
  margin-top: var(--space-md);
  padding: var(--space-md) var(--space-lg);
  font: var(--font-message);
  background: var(--panel-background);
  border: var(--panel-border);
  border-radius: var(--radius-panel);
  span {
    margin-left: auto;
    color: var(--color-text);
  }
  &:enabled:hover {
    border-color: var(--color-primary);
  }
}
.spell-page {
  max-width: 52rem;
  padding-top: var(--space-md);
}
nav {
  justify-content: space-between;
  flex-wrap: wrap;
  button {
    padding: 0 var(--space-sm);
  }
}

.identity,
.journey,
.stats,
.abilities {
  border: var(--panel-border);
  border-radius: var(--radius-panel);
  box-shadow: var(--shadow-panel);
}

.abilities {
  margin-top: var(--space-md);
}
.stats {
  margin: -2rem clamp(0rem, 1vw, 1rem) 0;
}

.journey {
  display: none;
}

@media (width < 55rem) {
  .with-detail {
    min-height: 100dvh;
    box-sizing: border-box;
    .sheet {
      display: none;
    }
  }
}
@media (min-width: 55rem) {
  // Keep the illustration's intrinsic size while reading a detail.
  // Reinserting the image can move the scroll anchor after focus returns.
  .journey,
  .detail {
    grid-area: 1 / 2;
  }
  .with-detail .journey {
    visibility: hidden;
  }
  main.with-detail,
  main:has(.journey) {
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
