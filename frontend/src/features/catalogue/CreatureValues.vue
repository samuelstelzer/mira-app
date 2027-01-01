<script setup lang="ts">
import { computed } from "vue";
import type { CreatureProfile } from "./propertyViewModel";
import PropertyIcon from "./PropertyIcon.vue";
import PropertyValue from "./PropertyValue.vue";
import DiceFormula from "@/shared/DiceFormula.vue";
const props = defineProps<{
  profile: CreatureProfile;
  language: "de" | "en";
}>();
const labels = computed(() =>
  props.language === "de"
    ? {
        hitPoints: "Trefferpunkte",
        fixed: "Festwert",
        roll: "Wurf",
        modifier: "Modifikator",
        or: "oder",
      }
    : {
        hitPoints: "Hit points",
        fixed: "Fixed",
        roll: "Roll",
        modifier: "Modifier",
        or: "or",
      },
);
const roll = computed(() => props.profile.hitPoints.roll);
</script>
<template>
  <dl>
    <div
      v-for="kind in ['hitPoints', 'initiative'] as const"
      :key="kind"
      class="stat"
    >
      <dt>
        <PropertyIcon :kind="kind" />{{
          kind === "hitPoints" ? labels.hitPoints : "Initiative"
        }}
      </dt>
      <dd>
        <span class="option"
          ><small>{{ labels.fixed }}</small
          ><PropertyValue :field="profile[kind].fixed" :language="language"
        /></span>
        <span class="alternative"
          ><small>{{ labels.or }}</small>
          <span v-if="kind === 'hitPoints'" class="option">
            <small>{{ labels.roll }}</small>
            <DiceFormula
              v-if="'faces' in roll"
              v-bind="roll"
              :language="language"
            />
            <PropertyValue v-else :field="roll" :language="language" />
          </span>
          <span v-else class="option"
            ><small>{{ labels.modifier }}</small>
            <PropertyValue
              signed
              :field="profile.initiative.modifier"
              :language="language"
          /></span>
        </span>
      </dd>
    </div>
  </dl>
</template>
<style scoped lang="scss">
dl,
dd {
  margin: 0;
}
dl {
  container-type: inline-size;
}
.stat {
  display: grid;
  align-items: center;
  gap: 0.45rem;
  grid-template-columns: minmax(0, 1fr) minmax(0, 2fr);
}
.stat + .stat {
  margin-top: var(--space-md);
}
dt,
dd,
.alternative {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}
dt {
  font: var(--font-control);
  hyphens: auto;
}
dd {
  flex-wrap: wrap;
  column-gap: var(--space-md);
}
.option {
  display: grid;
  min-width: 0;
  gap: 0.1rem;
}
dd > .option {
  min-width: 4rem;
}
.alternative {
  gap: var(--space-md);
  max-width: 100%;
}
small {
  font: var(--font-small);
}
.option small {
  color: var(--color-primary);
}
@container (max-width:26rem) {
  .stat {
    grid-template-columns: minmax(0, 1fr);
  }
}
@container (max-width:17rem) {
  dd,
  .alternative {
    column-gap: 0.6rem;
  }
  dd > .option {
    min-width: 0;
  }
}
</style>
