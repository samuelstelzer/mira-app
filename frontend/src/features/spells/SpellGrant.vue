<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import type { SpellRowViewModel } from "./spellRowViewModel";
const props = defineProps<{
  spell: SpellRowViewModel;
  alternatives: SpellRowViewModel[];
  language: "de" | "en";
}>();
const emit = defineEmits<{ switch: [row: SpellRowViewModel] }>();
const { t } = useI18n();
const personal = computed(() => props.spell.casting);
function change(event: Event) {
  const select = event.currentTarget;
  if (!(select instanceof HTMLSelectElement)) return;
  const target = props.alternatives.find((row) => row.key === select.value);
  if (target && target.key !== props.spell.key) emit("switch", target);
}
</script>
<template>
  <label v-if="alternatives.length > 1">
    <span>{{ t("grantSource") }}</span>
    <select :value="spell.key" @change="change">
      <option v-for="row in alternatives" :key="row.key" :value="row.key">
        {{ t(row.acquisitionId ? "featGrant" : "classGrant") }} ·
        {{ row.sourceName[language] ?? row.sourceName.de }}
      </option>
    </select>
  </label>
  <template v-else>
    <span>{{ t(spell.acquisitionId ? "featSource" : "spellSource") }}</span>
    <p>{{ spell.sourceName[language] ?? spell.sourceName.de }}</p>
  </template>
  <div class="state">
    <strong :class="{ ready: spell.prepared }">{{
      t(
        spell.acquisitionId
          ? "alwaysPrepared"
          : spell.prepared
            ? "prepared"
            : "notPrepared",
      )
    }}</strong>
    <strong v-if="personal || spell.favorite">{{
      t(spell.favorite ? "favorite" : "notFavorite")
    }}</strong>
  </div>
  <div
    v-if="personal"
    class="personal"
    role="group"
    :aria-label="t('grantValues')"
  >
    <div>
      <span>{{ t("castingAbility") }}</span>{{
        t("ability." + personal.ability + ".label")
      }}
    </div>
    <div v-if="personal.score !== undefined">
      <span>{{
        t(personal.statistic === "save" ? "spellSave" : "spellAttack")
      }}</span>{{
        personal.statistic === "attack" && personal.score >= 0 ? "+" : ""
      }}{{ personal.score }}
    </div>
    <div class="wide">
      <span>{{ t("grantCost") }}</span>{{
        t(
          personal.usesPerLongRest
            ? personal.allowsSlot
              ? "freeOrSlot"
              : "freeUse"
            : spell.rank
              ? "slotCost"
              : "unknown",
        )
      }}
    </div>
    <div class="wide">
      <span>{{ t("grantAvailability") }}</span>
      <strong
        :class="{
          ready: personal.available,
          blocked: personal.available === false,
        }"
        >{{
          t(
            personal.available
              ? "available"
              : personal.available === false
                ? "grantUnavailable"
                : "unknown",
          )
        }}</strong
      >
      <p v-if="personal.reason && personal.reason !== 'unknownCost'">
        {{ t(personal.reason, { level: personal.levelFrom }) }}
      </p>
      <p v-else-if="spell.acquisitionId">
        {{
          t("featLimits", {
            level: personal.levelFrom,
            rank: personal.rankMaximum,
          })
        }}
      </p>
    </div>
  </div>
</template>
<style scoped lang="scss">
span {
  display: block;
  color: var(--color-primary);
  font: var(--font-label);
  text-transform: uppercase;
  letter-spacing: var(--tracking-label);
  margin-bottom: var(--space-xs);
}
select {
  width: 100%;
  min-height: var(--control-height);
  border: var(--panel-border);
  border-radius: var(--radius-control);
  padding: 0 var(--space-sm);
  background: var(--panel-background);
  color: var(--color-text);
  font: var(--font-control);
}
p {
  margin: 0;
}
.state,
.personal {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-sm) var(--space-lg);
  margin-top: var(--space-sm);
}
.personal {
  padding: var(--space-md);
  background: var(--color-shade);
  border-radius: var(--radius-control);
  gap: var(--space-md);
}
.personal > div {
  flex: 1 1 7rem;
}
.personal > .wide {
  flex-basis: 100%;
}
strong,
.personal p {
  font: var(--font-control);
}
.ready {
  color: var(--color-accent);
}
.blocked {
  color: var(--color-primary);
}
</style>
