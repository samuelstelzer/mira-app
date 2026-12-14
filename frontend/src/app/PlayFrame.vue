<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { LanguageSwitch } from "../features/character-sheet";

const { t, locale } = useI18n();
const props = defineProps<{ initialLight?: boolean }>();
const light = ref(props.initialLight ?? false);
</script>

<template>
  <div class="frame" :lang="locale" :class="{ parchment: light }">
    <div class="masthead">
      <div class="brand">
        <svg
          aria-hidden="true"
          viewBox="0 0 36 36"
          width="32"
          height="32"
          fill="none"
          stroke="currentColor"
        >
          <path
            d="M18 1 33 10V26L18 35 3 26V10Z M3 10 18 7 33 10 28 25 18 35 8 25Z M8 25 18 7 28 25Z M18 1V7 M3 26 8 25 M28 25 33 26"
          />
        </svg>
        Mira
      </div>
      <LanguageSwitch />
      <button
        type="button"
        role="switch"
        :aria-checked="light"
        @click="light = !light"
      >
        {{ t("parchment") }}
        <span aria-hidden="true"></span>
      </button>
    </div>
    <slot />
  </div>
</template>

<style scoped>
.frame {
  min-height: 100dvh;
  background:
    radial-gradient(ellipse at 70% 8%, var(--glow), transparent 65%), var(--bg);
  color: var(--fg);
}
.parchment {
  --bg: #e7d8b8;
  --glow: #fcf4df;
  --panel: #f3e5c7;
  --fg: #302719;
  --gold: #6a4515;
  --accent: #28664d;
  --rim: #af976d;
  --shade: #f8edcffa;
}
.masthead,
.brand,
button {
  display: flex;
  align-items: center;
  gap: 0.6rem;
}
.masthead {
  max-width: 72rem;
  margin: auto;
  padding: 0.7rem clamp(1rem, 4vw, 3rem);
  border-bottom: 1px solid var(--rim);
  flex-wrap: wrap;
}
.brand {
  margin-right: auto;
  color: var(--gold);
  font-size: 1.65rem;
  letter-spacing: 0.03em;
}
button[role="switch"] {
  background: transparent;
  cursor: pointer;
  min-height: 44px;
  border: none;
  padding: 0;
  color: inherit;
  font:
    600 0.875rem "Segoe UI",
    sans-serif;
}
button[role="switch"]:focus-visible {
  outline: 3px solid var(--accent);
  outline-offset: 3px;
}
button span {
  display: flex;
  width: 2rem;
  border-radius: 2rem;
  padding: 3px;
  border: 1px solid var(--rim);
}
button span::after {
  content: "";
  background: var(--gold);
  border-radius: 50%;
  width: 1rem;
  height: 1rem;
}
button[aria-checked="true"] span {
  justify-content: flex-end;
  background: var(--accent);
}
button[aria-checked="true"] span::after {
  background: var(--glow);
}

@media (max-width: 24rem) {
  .brand svg {
    display: none;
  }
  .masthead {
    gap: 0.45rem;
  }
}
</style>
