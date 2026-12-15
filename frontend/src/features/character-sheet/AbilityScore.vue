<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import type { Abilities } from "./characterSource";
import { abilityModifier } from "./abilityModifier";
import { signedBonus } from "./signedBonus";

const props = defineProps<{ name: keyof Abilities; score: number }>();
const { t } = useI18n();
const modifier = computed(() => signedBonus(abilityModifier(props.score)));
</script>

<template>
  <div>
    <dt>
      <span aria-hidden="true">{{ t(`ability.${name}.abbr`) }}</span>
      <span class="sr-only">{{ t(`ability.${name}.label`) }}</span>
    </dt>
    <dd>
      <span class="sr-only">{{ t("abilityValue", { modifier, score }) }}</span>
      <strong aria-hidden="true">{{ modifier }}</strong>
      <span class="score" aria-hidden="true">{{ score }}</span>
    </dd>
  </div>
</template>

<style scoped lang="scss">
div {
  text-align: center;
}
dt {
  color: var(--color-primary);
  font: var(--font-label);
  letter-spacing: var(--tracking-label);
}
dd {
  display: grid;
  justify-items: center;
  gap: var(--space-xs);
  margin: var(--space-xs) 0 0;
}
strong {
  font: var(--font-value);
  color: var(--color-accent);
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
.score {
  border: var(--panel-border);
  border-radius: 50%;
  min-width: 2.6rem;
  line-height: 1.6;
  background: var(--color-surface);
}
</style>
