<script setup lang="ts">
import { useI18n } from "vue-i18n";
import RefreshValue from "@/shared/RefreshValue.vue";
defineProps<{
  portraitUrl?: string;
  name: string;
  level: number;
  maxHitPoints?: number;
  currentHitPoints?: number;
  temporaryHitPoints?: number;
  bloodied: boolean;
}>();
const { t } = useI18n();
</script>
<template>
  <header>
    <img
      v-if="portraitUrl"
      class="portrait"
      :src="portraitUrl"
      :alt="t('portrait', { name })"
    />
    <div>
      <p>
        <RefreshValue :value="level">{{ t("level", { level }) }}</RefreshValue>
      </p>
      <h1><RefreshValue :value="name" /></h1>
    </div>
    <div class="health">
      <div class="balance">
        <div>
          <span>{{ t("currentHP") }}</span><b
            :class="{ unknown: currentHitPoints === undefined }"
            ><RefreshValue :value="currentHitPoints ?? t('unknown')"
          /></b>
        </div>
        <div>
          <span>{{ t("maxHP") }}</span><strong
            :class="{ unknown: maxHitPoints === undefined }"
            ><RefreshValue :value="maxHitPoints ?? t('unknown')"
          /></strong>
        </div>
        <div>
          <span>{{ t("temporaryHP") }}</span><b
            :class="{ unknown: temporaryHitPoints === undefined }"
            ><RefreshValue :value="temporaryHitPoints ?? t('unknown')"
          /></b>
        </div>
      </div>
      <div class="state">
        <span v-if="bloodied" class="bloodied">Bloodied</span
        ><span>{{ t("savedHP") }}</span>
      </div>
    </div>
  </header>
</template>
<style scoped lang="scss">
header {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  gap: clamp(1rem, 2vw, 1.6rem);
  align-items: center;
  align-content: end;
  box-sizing: border-box;
  min-height: clamp(14rem, 25vw, 20rem);
  padding: var(--space-xl) clamp(1.2rem, 3vw, 2.5rem) 4rem;
  background:
    linear-gradient(0deg, var(--color-shade) 12%, transparent 92%),
    linear-gradient(
      100deg,
      var(--identity-shade, transparent) 12%,
      color-mix(in srgb, var(--color-shade) 85%, transparent) 36%,
      transparent 95%
    ),
    var(--color-surface) url("@mondwacht/tal.png") center / cover;
}

header:not(:has(.portrait)) {
  --identity-shade: var(--color-shade);
  grid-template-columns: minmax(0, 1fr) auto;
}
.portrait {
  width: clamp(4rem, 14vw, 7rem);
  aspect-ratio: 1;
  border: 2px solid var(--color-primary);
  outline: 1px solid var(--color-primary);
  outline-offset: 4px;
  border-radius: 50%;
  object-fit: cover;
  object-position: center 35%;
}

h1 {
  margin: var(--space-xs) 0 0;
  overflow-wrap: anywhere;
  font: var(--font-title);
  letter-spacing: var(--tracking-title);
  text-wrap: balance;
}

p,
.balance span {
  margin: 0;
  color: var(--color-primary);
  font: var(--font-label);
  text-transform: uppercase;
  letter-spacing: var(--tracking-label);
  overflow-wrap: anywhere;
}
.health {
  width: min(22rem, 45cqi);
  background: var(--color-shade);
  border: var(--panel-border);
  border-radius: var(--radius-panel);
  padding: var(--space-sm) 0;
  box-sizing: border-box;
}
.balance {
  display: grid;
  grid-template-rows: auto auto;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1.25fr);
  row-gap: var(--space-xs);
  text-align: center;
}
.balance div {
  display: grid;
  grid-row: span 2;
  grid-template-rows: subgrid;
  align-items: center;
  padding-inline: 0.18rem;
  overflow-wrap: anywhere;
}
.balance div + div {
  border-inline-start: var(--panel-border);
}
.balance span {
  text-transform: none;
  letter-spacing: normal;
}
.balance b,
.balance strong {
  font: var(--font-value);
  color: var(--color-accent);
}
.balance .unknown {
  font: var(--font-small);
  color: var(--color-text);
}
.state {
  display: flex;
  justify-content: center;
  gap: var(--space-md);
  margin-top: var(--space-xs);
  font: var(--font-small);
  color: var(--color-success);
}
.bloodied {
  font-weight: 700;
  color: var(--color-error);
}
@container (max-width: 46rem) {
  header {
    grid-template-columns: auto minmax(0, 1fr);
    padding: var(--space-lg) var(--space-md) 3rem;
  }
  header:not(:has(.portrait)) {
    grid-template-columns: minmax(0, 1fr);
  }
  .health {
    grid-column: 1/-1;
    width: 100%;
  }
}
</style>
