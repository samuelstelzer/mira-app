<script setup lang="ts">
import { RouterLink } from "vue-router";
import { useI18n } from "vue-i18n";
const { t } = useI18n({
  useScope: "local",
  messages: {
    de: {
      heading: "Wohin geht’s?",
      search: "Namenssuche",
      find: "Deutsche und englische Namen finden",
      sheet: "Charakterbogen",
      catalogue: "Nachschlagewerk",
      browse: "Regeln nach Kategorien durchstöbern",
      open: "Eigene Spielwerte ansehen",
    },
    en: {
      heading: "Where to?",
      search: "Name search",
      find: "Find German and English names",
      sheet: "Character sheet",
      catalogue: "Compendium",
      browse: "Browse rules by category",
      open: "View your character’s stats",
    },
  },
});
</script>
<template>
  <main>
    <h1>{{ t("heading") }}</h1>
    <nav>
      <RouterLink to="/catalogue">
        <svg viewBox="0 0 32 32" aria-hidden="true">
          <path
            d="M16 9Q10 5 2 7V25Q10 23 16 27Q22 23 30 25V7Q22 5 16 9V27M7 12L12 13M7 17L12 18M20 13L25 12M20 18L25 17"
          />
        </svg>
        {{ t("catalogue") }}<small>{{ t("browse") }}</small></RouterLink
      >
      <RouterLink to="/search">
        <svg viewBox="0 0 32 32" aria-hidden="true">
          <circle cx="13" cy="13" r="10" />
          <path d="M20 20L30 30" />
        </svg>
        {{ t("search") }}<small>{{ t("find") }}</small>
      </RouterLink>
      <RouterLink to="/sheet">
        <svg viewBox="0 0 32 32" aria-hidden="true">
          <path d="M5 4H27V20L16 29L5 20Z M10 21Q10 13 16 15Q22 13 22 21" />
          <circle cx="16" cy="11" r="4" />
        </svg>
        {{ t("sheet") }}<small>{{ t("open") }}</small></RouterLink
      >
    </nav>
  </main>
</template>
<style scoped lang="scss">
main {
  max-width: 68rem;
  padding: clamp(2rem, 10vh, 6rem) var(--page-gutter);
  margin: auto;
}
h1 {
  font: var(--font-title);
  letter-spacing: var(--tracking-title);
  margin: 0 0 var(--space-xl);
}
nav {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(16rem, 100%), 1fr));
  gap: var(--space-md);
}
a {
  display: grid;
  gap: var(--space-sm);
  padding: clamp(1rem, 4vw, 2rem);
  background: var(--panel-background);
  box-shadow: var(--shadow-panel);
  border: var(--panel-border);
  border-radius: var(--radius-panel);
  font: var(--font-message);
  font-size: clamp(1.4rem, 3vw, 1.9rem);
  color: var(--color-primary);
  text-decoration: none;
  overflow-wrap: anywhere;
  &:hover {
    border-color: currentColor;
  }
}
svg {
  width: 2.5rem;
  fill: none;
  stroke: var(--color-accent);
  stroke-width: 1.5;
  stroke-linejoin: round;
  margin-bottom: var(--space-md);
}
small {
  font: var(--font-control);
  color: var(--color-text);
}
</style>
