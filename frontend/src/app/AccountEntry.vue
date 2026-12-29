<script setup lang="ts">
import { useI18n } from "vue-i18n";
defineProps<{ state: "empty" | "multiple" | "denied" | "expired" }>();
defineEmits<{ back: [] }>();
const { t } = useI18n({
  useScope: "local",
  messages: {
    de: {
      empty: "Noch keine Figur",
      emptyBody:
        "Dein Konto ist bereit. Sobald du eine Figur hast, öffnet sich hier ihr Bogen.",
      multiple: "Mehrere Figuren",
      multipleBody:
        "Zu deinem Konto gehören mehrere Figuren. Die Auswahl ist noch nicht verfügbar.",
      denied: "Figur nicht verfügbar",
      deniedBody: "Dieser Link lässt sich mit deinem Konto nicht öffnen.",
      expired: "Sitzung beendet",
      expiredBody: "Melde dich erneut an, um dein Konto zu öffnen.",
      back: "Zurück zum Konto",
      again: "Zur Anmeldung",
    },
    en: {
      empty: "No characters yet",
      emptyBody:
        "Your account is ready. Once you have a character, the sheet will open here.",
      multiple: "Multiple characters",
      multipleBody:
        "You have several characters. Character selection isn’t available yet.",
      denied: "Character unavailable",
      deniedBody: "You can’t open this link with your account.",
      expired: "Session ended",
      expiredBody: "Sign in again to open your account.",
      back: "Back to account",
      again: "Go to sign-in",
    },
  },
});
</script>
<template>
  <main>
    <section>
      <svg
        aria-hidden="true"
        viewBox="0 0 120 44"
        fill="none"
        stroke="currentColor"
        stroke-linejoin="round"
      >
        <path
          d="M0 32h42l18 10 18-10h42M39 31l-9-5-8 4M81 31l9-5 8 4M60 2l18 10v20L60 42 42 32V12zM42 12l18 10 18-10M60 22v20"
        />
        <path
          d="M18 10l2 5 5 2-5 2-2 5-2-5-5-2 5-2zM102 10l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"
          fill="currentColor"
        />
      </svg>
      <h1>{{ t(state) }}</h1>
      <p role="status">{{ t(state + "Body") }}</p>
      <button
        type="button"
        v-if="state === 'denied' || state === 'expired'"
        @click="$emit('back')"
      >
        {{ t(state === "expired" ? "again" : "back") }}
      </button>
    </section>
  </main>
</template>
<style scoped lang="scss">
main {
  padding: clamp(2rem, 10dvh, 7rem) var(--page-gutter) var(--space-lg);
}
section {
  max-width: 28rem;
  margin: auto;
  text-align: center;
  overflow-wrap: anywhere;
  padding: clamp(1.25rem, 5vw, 2.5rem);
  border: var(--panel-border);
  background: var(--panel-background);
  border-radius: var(--radius-panel);
  box-shadow: var(--shadow-panel);
}
svg {
  width: 7.5rem;
  color: var(--color-primary);
}
h1 {
  font: var(--font-title);
  margin: var(--space-lg) 0;
}
p {
  margin: 0;
  font: 1rem/1.5 var(--font-ui);
}
button {
  margin-top: var(--space-lg);
  padding: var(--space-sm) var(--space-lg);
  background: var(--color-primary);
  color: var(--color-background);
  &:enabled:hover {
    background: color-mix(in srgb, var(--color-primary) 78%, var(--color-text));
  }
}
</style>
