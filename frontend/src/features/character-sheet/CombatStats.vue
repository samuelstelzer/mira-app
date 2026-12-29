<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { signedBonus } from "./signedBonus";
import RefreshValue from "@/shared/RefreshValue.vue";
import { ref } from "vue";
defineProps<{
  speedLink: string;
  armorClass: number;
  initiativeBonus: number;
  speedFeet: number;
}>();
defineEmits<{ explain: [event: MouseEvent] }>();
const speed = ref<HTMLAnchorElement>();
defineExpose({ focusSpeed: () => speed.value?.focus({ preventScroll: true }) });
const { t } = useI18n();
</script>
<template>
  <dl>
    <div>
      <dt :aria-label="t('armorClass')">{{ t("ac") }}</dt>
      <dd><RefreshValue :value="armorClass" /></dd>
    </div>
    <div>
      <dt>{{ t("initiative") }}</dt>
      <dd><RefreshValue :value="signedBonus(initiativeBonus)" /></dd>
    </div>
    <div class="movement">
      <dt id="speed-label">{{ t("speed") }}</dt>
      <dd>
        <a
          ref="speed"
          :href="speedLink"
          aria-labelledby="speed-label speed-value"
          @click="$emit('explain', $event)"
        >
          <span id="speed-value"
            ><RefreshValue :value="speedFeet">{{
              t("distance", { feet: speedFeet })
            }}</RefreshValue></span
          >
        </a>
      </dd>
    </div>
  </dl>
</template>
<style scoped lang="scss">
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
.movement {
  position: relative;
  margin-inline: var(--space-xs);
  margin-left: 0;
  a {
    color: var(--color-accent);
    text-decoration-thickness: 1px;
    text-underline-offset: 0.14em;
    &::after {
      content: "";
      position: absolute;
      inset: -0.3rem 0 -0.3rem var(--space-xs);
      border-radius: var(--radius-control);
    }
    &:focus {
      outline: var(--focus-ring);
      outline-offset: 3px;
    }
    &:hover::after {
      background: color-mix(in srgb, var(--color-accent) 9%, transparent);
    }
  }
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
