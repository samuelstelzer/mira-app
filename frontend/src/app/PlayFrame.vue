<script setup lang="ts">
import { SwitchRoot } from "reka-ui";
import { provide, ref } from "vue";
import { mastheadTarget } from "@/shared/mastheadTarget";
import { useI18n } from "vue-i18n";
import { LanguageSwitch } from "@/features/character-sheet/ui";

const { t, locale } = useI18n();
const props = defineProps<{
  home?: boolean;
  initialTheme?: "light" | "dark";
}>();
const dark = ref(props.initialTheme !== "light");
const tools = ref<HTMLElement | null>(null);
provide(mastheadTarget, tools);
</script>

<template>
  <div class="frame" :lang="locale" :data-theme="dark ? 'dark' : 'light'">
    <div class="masthead">
      <component
        :is="home ? 'a' : 'div'"
        class="brand"
        :href="home ? '#/' : undefined"
        :aria-label="
          home
            ? locale === 'de'
              ? 'Mira – Startseite'
              : 'Mira – Home'
            : undefined
        "
      >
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
      </component>
      <div class="tools" ref="tools"></div>
      <LanguageSwitch />
      <SwitchRoot
        v-model="dark"
        class="theme-switch"
        :aria-label="t('darkMode')"
        :title="t('darkMode')"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          width="24"
          height="24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path class="moon" d="M20.5 14A9 9 0 0 1 10 3.5 9 9 0 1 0 20.5 14Z" />
          <g class="sun">
            <circle cx="12" cy="12" r="4" />
            <path
              d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"
            />
          </g>
        </svg>
      </SwitchRoot>
    </div>
    <slot />
  </div>
</template>

<style scoped lang="scss">
.frame {
  min-height: 100dvh;
  background: var(--page-background);
  color: var(--color-text);
}
.masthead,
.brand {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
}
.masthead {
  position: relative;
  max-width: var(--page-width);
  margin: auto;
  padding: 0.7rem var(--page-gutter);
  border-bottom: var(--panel-border);
  flex-wrap: wrap;
}
.brand {
  text-decoration: none;
  margin-right: auto;
  color: var(--color-primary);
  font-size: 1.65rem;
  letter-spacing: 0.03em;
}
.theme-switch {
  display: grid;
  place-items: center;
  width: var(--control-height);
  padding: 0;
  border-radius: 50%;

  .moon,
  .sun {
    transform-origin: center;

    @media (prefers-reduced-motion: no-preference) {
      transition:
        transform 320ms cubic-bezier(0.2, 0.8, 0.2, 1),
        opacity 180ms ease;
    }
  }

  &[aria-checked="true"] .sun {
    opacity: 0;
    transform: rotate(90deg) scale(0.35);
  }

  &[aria-checked="false"] .moon {
    opacity: 0;
    transform: rotate(-90deg) scale(0.35);
  }
}

@media (max-width: 24rem) {
  .brand svg {
    display: none;
  }
  .masthead {
    gap: var(--space-xs);
  }
}
.tools:empty {
  display: none;
}
@media (max-width: 470px) {
  .masthead:has(.tools:not(:empty)) {
    gap: 0.15rem;
    .brand {
      font-size: 1.4rem;
    }
    .brand svg {
      display: none;
    }
    button[lang] {
      padding-inline: 0.3rem;
    }
  }
}
</style>
