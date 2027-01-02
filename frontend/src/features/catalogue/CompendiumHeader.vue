<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
const input = defineModel<string>({ required: true });
const field = ref<HTMLInputElement>();
const { t } = useI18n({
  useScope: "local",
  messages: {
    de: {
      title: "Nachschlagewerk",
      kicker: "Regeln & Wissen",
      scope: "Auswahl aus Beispielpublikationen",
      label: "Deutscher oder englischer Name",
      placeholder: "Name auf Deutsch oder Englisch",
      clear: "Eingabe löschen",
    },
    en: {
      title: "Compendium",
      kicker: "Rules & lore",
      scope: "Selection from sample publications",
      label: "German or English name",
      placeholder: "German or English name",
      clear: "Clear search",
    },
  },
});
function focus(caret?: number) {
  field.value?.focus({ preventScroll: true });
  if (caret !== undefined) field.value?.setSelectionRange(caret, caret);
}
function clear() {
  input.value = "";
  focus();
}
defineExpose({ focus, caret: () => field.value?.selectionStart ?? undefined });
</script>
<template>
  <header>
    <div class="content">
      <div class="kicker">{{ t("kicker") }}</div>
      <h1>{{ t("title") }}</h1>
      <div class="field">
        <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="10" cy="10" r="7" />
          <path d="M15 15L21 21" />
        </svg>
        <input
          ref="field"
          v-model="input"
          type="search"
          autocomplete="off"
          spellcheck="false"
          :aria-label="t('label')"
          :placeholder="t('placeholder')"
          @keydown.esc.prevent="clear"
        />
        <button
          v-if="input"
          type="button"
          :aria-label="t('clear')"
          @click="clear"
        >
          ×
        </button>
      </div>
      <p>{{ t("scope") }}</p>
    </div>
  </header>
</template>
<style scoped lang="scss">
header {
  background:
    radial-gradient(ellipse at 86% 0, #354968 0, transparent 63%),
    linear-gradient(110deg, #081423, #142638);
  border-bottom: var(--panel-border);
  color: #fff3dc;
}
.content {
  max-width: 64.5rem;
  margin: auto;
  padding: clamp(1.25rem, 3vw, 2rem) var(--page-gutter) var(--space-md);
}
h1 {
  font: var(--font-reading-title);
  font-size: clamp(1.875rem, 4vw, 2.875rem);
  letter-spacing: var(--tracking-title);
  margin: var(--space-xs) 0 var(--space-md);
  text-shadow: 0 2px 6px #0006;
}
.kicker {
  font: var(--font-label);
  font-size: 0.75rem;
  color: #efcf97;
  letter-spacing: var(--tracking-label);
  text-transform: uppercase;
}
p {
  font: var(--font-small);
  margin: var(--space-xs) 0 0;
  text-shadow: 0 1px 3px #000;
}
.field {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  max-width: 42rem;
  border: 1px solid #c3a778;
  background: var(--color-shade);
  color: var(--color-primary);
  border-radius: var(--radius-control);
  padding: 0 var(--space-xs) 0 var(--space-md);
  box-shadow: var(--shadow-panel);
  &:focus-within {
    outline: var(--focus-ring);
    outline-offset: 3px;
  }
  button {
    min-width: var(--control-height);
    font-size: 1.75rem;
    &:focus-visible {
      outline-offset: -3px;
    }
  }
}
svg {
  flex: none;
  stroke: currentColor;
  stroke-width: 2;
  fill: none;
  stroke-linecap: round;
}
input {
  flex: 1;
  min-width: 0;
  min-height: 3.3rem;
  font: var(--font-control);
  font-weight: 400;
  font-size: 1rem;
  border: none;
  outline: none;
  color: var(--color-text);
  background: transparent;
  &::placeholder {
    color: var(--color-text);
    opacity: 0.82;
  }
  &::-webkit-search-cancel-button {
    display: none;
  }
}
</style>
