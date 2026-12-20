<script setup lang="ts">
import { useI18n } from "vue-i18n";
import {
  abilityNames,
  type Abilities,
} from "@/features/character-sheet/overview/characterSheetViewModel";
import AbilityScore from "./AbilityScore.vue";

defineProps<{ abilities: Abilities }>();
const { t } = useI18n();
</script>

<template>
  <section>
    <h2>{{ t("abilities") }}</h2>
    <dl>
      <AbilityScore
        v-for="name in abilityNames"
        :key="name"
        :name="name"
        v-bind="abilities[name]"
      />
    </dl>
  </section>
</template>

<style scoped lang="scss">
section {
  background: var(--panel-background);
  padding: var(--space-md);
}
h2 {
  display: flex;
  align-items: center;
  gap: var(--space-md);
  margin: 0 0 var(--space-md);
  color: var(--color-primary);
  font: var(--font-message);
}
h2::before,
h2::after {
  content: "";
  flex: 1;
  border-top: var(--panel-border);
}
dl {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  margin: 0;
  gap: var(--space-md) var(--space-xs);
}
@media (max-width: 34rem) {
  dl {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
</style>
