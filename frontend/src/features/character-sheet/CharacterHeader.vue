<script setup lang="ts">
import { computed, ref } from "vue";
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
const directions = computed(() => ({ up: t("hpUp"), down: t("hpDown") }));
const dismissed = ref(false);
function showSaved(event: MouseEvent) {
  dismissed.value = false;
  if (event.currentTarget instanceof HTMLButtonElement)
    event.currentTarget.focus({ preventScroll: true });
}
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
      <div class="status-line">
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
    </div>
    <div class="health">
      <div class="balance">
        <div>
          <span>{{ t("currentHP") }}</span><b
            :class="{ unknown: currentHitPoints === undefined }"
            ><RefreshValue
              :directions="directions"
              :value="currentHitPoints ?? t('unknown')"
          /></b>
        </div>
        <div>
          <span>{{ t("maxHP") }}</span><strong
            :class="{ unknown: maxHitPoints === undefined }"
            ><RefreshValue
              :directions="directions"
              :value="maxHitPoints ?? t('unknown')"
          /></strong>
        </div>
        <div>
          <span>{{ t("temporaryHP") }}</span><b
            :class="{ unknown: temporaryHitPoints === undefined }"
            ><RefreshValue
              :directions="directions"
              :value="temporaryHitPoints ?? t('unknown')"
          /></b>
        </div>
      </div>
      <button
        type="button"
        class="saved"
        :aria-label="t('savedHP')"
        :class="{ dismissed }"
        @focus="dismissed = false"
        @pointerenter="dismissed = false"
        @click="showSaved"
        @keydown.esc="dismissed = true"
      >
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
        <span aria-hidden="true">{{ t("savedHP") }}</span>
      </button>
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
  position: relative;
  container-type: inline-size;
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
  display: grid;
  place-items: center;
  position: absolute;
  right: 0.55rem;
  top: 0.4rem;
  width: 1.4rem;
  height: 1.4rem;
  min-height: 0;
  padding: 0;
  border-radius: 50%;
  color: var(--color-success);
  &::after {
    content: "";
    position: absolute;
    inset: -0.35rem -0.45rem auto auto;
    width: var(--control-height);
    height: var(--control-height);
  }
  svg {
    width: 1.22rem;
    height: 1.22rem;
  }
  span {
    display: none;
    position: absolute;
    white-space: nowrap;
    right: 0;
    bottom: calc(100% + 0.35rem);
    padding: 0.32rem 0.62rem;
    color: var(--color-text);
    background: var(--color-surface);
    border: var(--panel-border);
    border-radius: var(--radius-control);
    box-shadow: var(--shadow-panel);
    z-index: 5;
  }
  &:focus:not(.dismissed) span {
    display: block;
  }
  @media (hover: hover) {
    &:hover:not(.dismissed) span {
      display: block;
    }
  }
}
@container (max-width:425px) {
  .saved {
    right: 0.35rem;
    top: 0.3rem;
    width: 1.22rem;
    height: 1.22rem;
    svg {
      width: 1.05rem;
      height: 1.05rem;
    }
    &::after {
      right: -0.28rem;
      top: -0.18rem;
    }
  }
  .balance {
    margin-right: 1.55rem;
  }
  .balance span {
    font-size: 0.77rem;
  }
}
.status-line {
  margin-top: 0.45rem;
  min-height: 1.9rem;
}
.bloodied {
  display: flex;
  align-items: center;
  gap: var(--space-xs);
  min-height: 1.9rem;
  width: fit-content;
  max-width: 100%;
  box-sizing: border-box;
  padding: 0.25rem 0.55rem;
  color: light-dark(#952629, #ff9997);
  border-radius: var(--radius-control);
  background: color-mix(in srgb, currentColor 8%, var(--color-shade));
  border: 1px solid color-mix(in srgb, currentColor 65%, transparent);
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
