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
      <span v-if="bloodied" class="bloodied">
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linejoin="round"
          stroke-linecap="round"
        >
          <path d="M12 21 3.5 12.4C-1 7 5 1 10 5l2 2 2-2c5-4 11 2 6.5 7.4Z" />
          <path d="M5 14h14l-7 7Z" fill="currentColor" stroke="none" />
          <path d="M6 14h12" />
        </svg>
        Bloodied
      </span>
    </div>
    <div class="health">
      <div class="balance">
        <div>
          <span>{{ t("currentHP") }}</span><b
            :class="{ unknown: currentHitPoints === undefined }"
            ><RefreshValue
              underline-only
              :value="currentHitPoints ?? t('unknown')"
          /></b>
        </div>
        <div>
          <span>{{ t("maxHP") }}</span><strong
            :class="{ unknown: maxHitPoints === undefined }"
            ><RefreshValue underline-only :value="maxHitPoints ?? t('unknown')"
          /></strong>
        </div>
        <div>
          <span>{{ t("temporaryHP") }}</span><b
            :class="{ unknown: temporaryHitPoints === undefined }"
            ><RefreshValue
              underline-only
              :value="temporaryHitPoints ?? t('unknown')"
          /></b>
        </div>
      </div>
      <div class="saved">
        <svg
          aria-hidden="true"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="m2 8 4 4 8-8" />
        </svg>
        <span>{{ t("savedHP") }}</span>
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
      transparent 12%,
      color-mix(in srgb, var(--color-shade) 85%, transparent) 36%,
      transparent 95%
    ),
    var(--color-surface) url("@mondwacht/tal.png") center / cover;
}

header:not(:has(.portrait)) {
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
.saved {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-xs);
  margin-top: var(--space-xs);
  font: var(--font-small);
  color: var(--color-success);
}
.saved svg {
  width: 1em;
  height: 1em;
}
.bloodied {
  display: flex;
  align-items: center;
  gap: var(--space-xs);
  margin-top: var(--space-xs);
  color: light-dark(#922e28, #ffa298);
  font: var(--font-control);
  overflow-wrap: anywhere;
}
.bloodied svg {
  flex: none;
  width: 1.125rem;
  height: 1.125rem;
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
