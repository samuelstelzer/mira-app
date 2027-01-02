<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { computed, nextTick, provide, ref, watch } from "vue";
import RefreshValue from "@/shared/RefreshValue.vue";
import { refreshKey } from "@/shared/refreshKey";
import FeatCost from "./FeatCost.vue";
import Counters from "./Counters.vue";
import HitDice from "./HitDice.vue";
import SlotAction from "./SlotAction.vue";
import type {
  DicePool,
  CounterPool,
  FeatCostViewModel,
  ResourcePreview,
  ResourceIntent,
} from "./resourceChoiceViewModel";
import { SpellSlots } from "@/features/resources/ui";
import type { SpellSlotViewModel } from "@/features/resources";
import { SpellList } from "@/features/spells/ui";
import type { SpellRowViewModel } from "@/features/spells";
import CharacterHeader from "./CharacterHeader.vue";
import CompactIdentity from "./CompactIdentity.vue";
import type { CharacterSheetViewModel } from "@/features/character-sheet/overview/characterSheetViewModel";
import ArmorCalculation from "./ArmorCalculation.vue";
import CombatStats from "./CombatStats.vue";
import AbilityScores from "./AbilityScores.vue";

const emit = defineEmits<{ resourceAction: [intent: ResourceIntent] }>();
const props = defineProps<{
  playActive?: boolean;
  slotActive?: boolean;
  resourceBlocked?: boolean;
  draftBlocked?: boolean;
  previews?: ResourcePreview[];
  character: CharacterSheetViewModel & {
    hitDice?: DicePool[];
    counters?: CounterPool[];
    feat?: FeatCostViewModel;
    spells: SpellRowViewModel[];
    spellSlots: SpellSlotViewModel[];
  };
}>();
const { t, locale } = useI18n();
provide(refreshKey, { snapshot: () => props.character, locale });
const featPreview = computed(() => props.previews?.find((p) => p.feat));
const direct = computed(() => props.previews?.filter((p) => !p.feat) ?? []);
const missingChoices = computed(() =>
  direct.value
    .filter((choice) => !choice.dice && !choice.counter)
    .filter(
      (choice) =>
        !props.character.spellSlots.some(
          (group) =>
            (group.pool === "pact" ? group.sources[0]?.id : undefined) ===
              choice.pactSourceId &&
            group.ranks?.some((row) => row.rank === choice.rank),
        ),
    ),
);
const showSpells = ref(false);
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
  <main :class="{ 'spell-page': showSpells }">
    <section
      v-for="choice in missingChoices"
      :key="choice.id"
      class="missing-slot"
    >
      {{
        t("slotUnavailable", {
          rank: choice.rank,
          pool: t(choice.pactSourceId ? "pactMagic" : "sharedSlots"),
        })
      }}
      <SlotAction
        :rank="choice.rank"
        :pact-source-id="choice.pactSourceId"
        :remaining="null"
        :maximum="0"
        :previews="[choice]"
        @action="emit('resourceAction', $event)"
      />
    </section>
    <div v-if="!showSpells" class="sheet">
      <div v-if="$slots.default" class="session"><slot /></div>
      <CharacterHeader
        class="identity"
        :portrait-url="character.portraitUrl"
        :name="character.name"
        :level="character.level"
        :current-hit-points="character.currentHitPoints"
        :temporary-hit-points="character.temporaryHitPoints"
        :bloodied="character.bloodied"
        :max-hit-points="character.maxHitPoints"
      />
      <CombatStats
        class="stats"
        :armor-class="character.armorClass"
        :initiative-bonus="character.initiativeBonus"
        :speed-feet="character.speedFeet"
      />
      <ArmorCalculation
        v-if="character.armorDetails"
        :armor="character.armorDetails"
      />
      <slot name="damage" />
      <AbilityScores class="abilities" :abilities="character.abilities" />
      <SpellSlots
        v-if="character.spellSlots.length"
        class="slots"
        :pools="character.spellSlots"
        v-slot="{ rank, remaining, maximum, pactSourceId }"
      >
        <SlotAction
          v-if="slotActive || previews?.length"
          :rank="rank"
          :remaining="remaining"
          :maximum="maximum"
          :pact-source-id="pactSourceId"
          :previews="previews ?? []"
          :active="slotActive"
          :blocked="resourceBlocked"
          @action="emit('resourceAction', $event)"
        />
      </SpellSlots>
      <FeatCost
        v-if="character.feat || featPreview"
        class="slots"
        :feat="character.feat"
        :preview="featPreview"
        :shared="character.spellSlots.find((group) => group.pool === 'shared')"
        :occupied="direct.some((p) => p.rank === 1 && !p.pactSourceId)"
        :active="playActive"
        :blocked="resourceBlocked"
        :draft-blocked="draftBlocked"
        @action="emit('resourceAction', $event)"
      />
      <Counters
        class="slots"
        :pools="character.counters ?? []"
        :previews="direct"
        :active="playActive"
        :blocked="resourceBlocked"
        :draft-blocked="draftBlocked"
        @action="emit('resourceAction', $event)"
      />
      <HitDice
        class="slots"
        :pools="character.hitDice ?? []"
        :previews="previews ?? []"
        :active="playActive"
        :draft-blocked="draftBlocked"
        :blocked="resourceBlocked"
        @action="emit('resourceAction', $event)"
      />
      <button
        v-if="character.spells.length"
        ref="entry"
        type="button"
        class="spell-entry"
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
    <SpellSlots
      v-if="showSpells && character.spellSlots.length"
      :pools="character.spellSlots"
      v-slot="{ rank, remaining, maximum, pactSourceId }"
    >
      <SlotAction
        v-if="slotActive || previews?.length"
        :rank="rank"
        :remaining="remaining"
        :maximum="maximum"
        :pact-source-id="pactSourceId"
        :previews="previews ?? []"
        :active="slotActive"
        :blocked="resourceBlocked"
        @action="emit('resourceAction', $event)"
      />
    </SpellSlots>
    <SpellList
      v-if="character.spells.length"
      :visible="showSpells"
      :spells="character.spells"
    />
  </main>
</template>

<style scoped lang="scss">
.missing-slot {
  padding: var(--space-md);
  background: var(--color-shade);
  border-radius: var(--radius-control);
  font: var(--font-control);
  color: var(--color-warning);
}
main {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-lg);
  max-width: var(--page-width);
  margin: auto;
  padding: var(--page-gutter);
}

.sheet {
  container-type: inline-size;
  display: grid;
  grid-template-rows: 1fr auto auto;
  &:has(> .session) {
    grid-template-rows: auto 1fr auto auto;
  }
  .session {
    margin-bottom: var(--space-md);
  }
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

.slots,
.abilities {
  margin-top: var(--space-md);
}
.stats {
  margin: -2rem clamp(0rem, 1vw, 1rem) 0;
}

.journey {
  display: none;
}

@media (min-width: 55rem) {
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
