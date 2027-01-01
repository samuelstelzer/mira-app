<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { ref, watch } from "vue";
import type {
  LevelViewModel,
  SaveStateViewModel,
  SavedEntryViewModel,
  CharacterDraftViewModel,
} from "@/features/character-sheet";
import { CharacterEditor } from "@/features/character-sheet/ui";
const props = defineProps<{
  state: "empty" | "multiple" | "denied" | "expired";
  draft?: CharacterDraftViewModel;
  levels?: LevelViewModel;
  storageError?: boolean;
  saveState?: SaveStateViewModel;
  unavailable?: "peer" | "offline" | "refreshing";
  pending?: boolean;
  comparison?: SavedEntryViewModel;
}>();
defineEmits<{
  back: [];
  edit: [draft: CharacterDraftViewModel];
  discard: [];
  save: [draft: CharacterDraftViewModel];
}>();
const enter = ref<HTMLButtonElement>();
watch(
  () => props.draft,
  (draft, previous) => {
    if (!draft && previous) enter.value?.focus();
  },
  { flush: "post" },
);
const { t } = useI18n({
  useScope: "local",
  messages: {
    de: {
      empty: "Noch keine Figur",
      emptyBody:
        "Für deinen ersten Bogen genügt ein Name. Grundwerte kannst du offenlassen.",
      enter: "Figur erfassen",
      pending: "Speicherung unbestätigt. Eine weitere Anlage ist gesperrt.",
      storage:
        "Erlaube den Zugriff auf den Browserspeicher, damit Mira beim Abmelden vor offenen Eingaben warnen kann.",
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
        "A name is enough for your first sheet. You can leave base scores blank.",
      enter: "Enter character",
      pending: "Save unconfirmed. Creating another character is blocked.",
      storage:
        "Allow browser storage so Mira can warn you about unfinished input when signing out.",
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
  <CharacterEditor
    v-if="state === 'empty' && draft && !storageError"
    :draft="draft"
    :levels="levels"
    :state="saveState"
    :unavailable="unavailable"
    :comparison="comparison"
    @save="$emit('save', draft)"
    @edit="$emit('edit', $event)"
    @discard="$emit('discard')"
  />
  <main v-else class="account">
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
      <p role="status">
        {{ t(state === "empty" && pending ? "pending" : state + "Body") }}
      </p>
      <p v-if="state === 'empty' && storageError" role="alert">
        {{ t("storage") }}
      </p>
      <button
        v-if="state === 'empty' && !pending"
        ref="enter"
        type="button"
        @click="$emit('edit', draft ?? {})"
      >
        {{ t("enter") }}
      </button>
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
.account {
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
  max-width: 100%;
  overflow-wrap: anywhere;
  padding: var(--space-sm) var(--space-lg);
  background: var(--color-primary);
  color: var(--color-background);
  &:enabled:hover {
    background: color-mix(in srgb, var(--color-primary) 78%, var(--color-text));
  }
}
</style>
