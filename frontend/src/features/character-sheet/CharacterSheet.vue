<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { nextTick, provide, ref, watch } from "vue";
import RefreshValue from "@/shared/RefreshValue.vue";
import { refreshKey } from "@/shared/refreshKey";
import type {
  InventoryRowViewModel,
  EquipmentActionViewModel,
  EquipmentGroupViewModel,
  ItemOptionViewModel,
  CountActionViewModel,
  CorrectionViewModel,
} from "@/features/inventory";
import { InventoryList } from "@/features/inventory/ui";
import { SpellList } from "@/features/spells/ui";
import type { SpellRowViewModel } from "@/features/spells";
import CharacterHeader from "./CharacterHeader.vue";
import CompactIdentity from "./CompactIdentity.vue";
import type { CharacterSheetViewModel } from "@/features/character-sheet/overview/characterSheetViewModel";
import ArmorCalculation from "./ArmorCalculation.vue";
import CombatStats from "./CombatStats.vue";
import AbilityScores from "./AbilityScores.vue";

defineEmits<{
  count: [action: CountActionViewModel];
  equip: [action: EquipmentActionViewModel];
}>();
const props = defineProps<{
  equipmentGroups?: EquipmentGroupViewModel[];

  edits?: CorrectionViewModel[];
  editable?: boolean;
  writable?: boolean;
  saved?: { item: string; total: number; awaitingRead?: boolean };
  character: CharacterSheetViewModel & {
    spells: SpellRowViewModel[];
    inventory: InventoryRowViewModel[];
    itemOptions?: ItemOptionViewModel[];
  };
}>();
const { t, locale } = useI18n();
provide(refreshKey, { snapshot: () => props.character, locale });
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
    <div v-if="!showSpells" class="sheet">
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
        :provisional="
          equipmentGroups?.some((group) => !group.armor && group.provisional)
        "
        :provisional-armor="
          equipmentGroups?.some((group) => group.armor && group.provisional)
        "
      />
      <ArmorCalculation
        v-if="character.armorDetails"
        :armor="character.armorDetails"
      />
      <slot name="damage" />
      <AbilityScores class="abilities" :abilities="character.abilities" />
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
    <InventoryList
      class="inventory"
      :visible="!showSpells"
      :items="character.inventory"
      :options="character.itemOptions"
      :edits="edits"
      :editable="editable"
      :writable="writable"
      :saved="saved"
      :equipment-groups="equipmentGroups"
      @equip="$emit('equip', $event)"
      @count="$emit('count', $event)"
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

.inventory {
  grid-column: 1 / -1;
}
.sheet {
  container-type: inline-size;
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
