<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { signedBonus } from "./signedBonus";
import RefreshValue from "@/shared/RefreshValue.vue";
defineProps<{
  armorClass: number;
  initiativeBonus: number;
  speedFeet: number;
  provisional?: boolean;
  provisionalArmor?: boolean;
}>();
const { t } = useI18n();
</script>
<template>
  <dl>
    <div>
      <dt :aria-label="t('armorClass')">{{ t("ac") }}</dt>
      <dd>
        <RefreshValue :value="armorClass" /><small v-if="provisionalArmor">{{
          t("provisional")
        }}</small>
      </dd>
    </div>
    <div>
      <dt>{{ t("initiative") }}</dt>
      <dd><RefreshValue :value="signedBonus(initiativeBonus)" /></dd>
    </div>
    <div>
      <dt>{{ t("speed") }}</dt>
      <dd>
        <RefreshValue :value="speedFeet">{{
          t("distance", { feet: speedFeet })
        }}</RefreshValue>
        <small v-if="provisional">{{ t("provisional") }}</small>
      </dd>
    </div>
  </dl>
</template>
<style scoped lang="scss">
small {
  display: block;
  font: var(--font-small);
  color: var(--color-warning);
}
dl {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  text-align: center;
  margin: 0;
  padding: var(--space-md) 0;
  background: var(--panel-background);
}
div + div {
  border-inline-start: var(--panel-border);
}
dt {
  font: var(--font-label);
  color: var(--color-primary);
  overflow-wrap: anywhere;
}
dd {
  font: var(--font-value);
  margin: var(--space-xs) 0 0;
  overflow-wrap: anywhere;
}
@media (max-width: 24rem) {
  dt {
    font-size: 0.75rem;
  }
  dd {
    font-size: 1.25rem;
  }
}
</style>
