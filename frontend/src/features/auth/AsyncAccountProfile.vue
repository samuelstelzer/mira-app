<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { ref, onMounted, watch } from "vue";
import { useProfile } from "@/features/auth/composables/useProfile";
import ProfileRoles from "./ProfileRoles.vue";
const heading = ref<HTMLHeadingElement>();
onMounted(() => heading.value?.focus());
const {
  profile,
  error,
  isLoading,
  retry,
  state,
  draft,
  saving,
  blocked,
  offline,
  edit,
  change,
  revise,
  discardDraft,
  save,
  reconcile,
} = useProfile();
const field = ref<HTMLInputElement>();
const notice = ref<HTMLParagraphElement>();
watch(notice, (element) => element?.focus(), { flush: "post" });
const editButton = ref<HTMLButtonElement>();
watch(
  () => (blocked.value ? "blocked" : draft.value ? "editing" : "view"),
  (mode) => {
    if (mode === "editing") field.value?.focus();
    if (mode === "view") editButton.value?.focus();
  },
  { flush: "post" },
);
watch(
  state,
  (current) => {
    if (current === "invalid") field.value?.focus();
    if (
      current === "missing" ||
      current === "checkFailed" ||
      current === "unconfirmed" ||
      current === "conflict"
    )
      notice.value?.focus();
  },
  { flush: "post" },
);
const { t } = useI18n({
  useScope: "local",
  messages: {
    de: {
      title: "Kontoprofil",
      name: "Anzeigename",
      roles: "Rollen am Spieltisch",
      none: "Keine Rolle ausgewählt",
      player: "Spieler",
      dm: "Spielleitung",
      both: "Spieler und Spielleitung",
      loading: "Dein Profil wird geladen …",
      error: "Dein Profil lässt sich gerade nicht laden.",
      retry: "Erneut versuchen",
      back: "Zurück",
      edit: "Profil bearbeiten",
      cancel: "Abbrechen",
      save: "Speichern",
      saving: "Wird gespeichert …",
      saved: "Profil gespeichert.",
      draft: "Dein Entwurf",
      submitted: "Deine Änderung",
      checkFailed: "Speicherung weiterhin unbestätigt. Bitte prüfe sie erneut.",
      current: "Gespeichertes Profil",
      invalid: "Gib 1 bis 64 Zeichen in einer Zeile ein, ohne Steuerzeichen.",
      multiline: "Text nicht eingefügt. Verwende nur eine Zeile.",
      failed: "Dein Profil wurde nicht gespeichert. Versuche es erneut.",
      offline:
        "Du bist offline. Sobald du wieder online bist, kannst du speichern.",
      conflict:
        "Dein Profil wurde inzwischen geändert. Wenn du das gespeicherte Profil behältst, wird dein Entwurf verworfen.",
      keep: "Gespeichertes Profil behalten",
      revise: "Entwurf überarbeiten",
      unconfirmed:
        "Speicherung unbestätigt. Prüfe, ob deine Änderung gespeichert wurde.",
      check: "Speicherung prüfen",
      checking: "Speicherung wird geprüft …",
      checkOffline:
        "Du bist offline. Die Prüfung ist wieder möglich, sobald du online bist.",
      missing:
        "Für diese Änderung liegt noch keine Bestätigung vor. Du kannst dieselbe Speicherung sicher wiederholen.",
      repeat: "Speicherung wiederholen",
      confirmed:
        "Die ursprüngliche Speicherung ist bestätigt. Du siehst das aktuelle Profil.",
      lastKnown: "Zuletzt bekannter Stand",
      storage:
        "Der Browser konnte deine Eingabe nicht sichern. Prüfe den verfügbaren Speicher.",
    },
    en: {
      title: "Account profile",
      name: "Display name",
      roles: "Roles at the table",
      none: "No role selected",
      player: "Player",
      dm: "Dungeon Master",
      both: "Player and Dungeon Master",
      loading: "Loading your profile…",
      error: "We couldn’t load your profile.",
      retry: "Try again",
      back: "Back",
      edit: "Edit profile",
      cancel: "Cancel",
      save: "Save",
      saving: "Saving…",
      saved: "Profile saved.",
      draft: "Your draft",
      submitted: "Your change",
      checkFailed: "Save still unconfirmed. Please check again.",
      current: "Saved profile",
      invalid:
        "Enter 1 to 64 characters on one line without control characters.",
      multiline: "Text not inserted. Use a single line.",
      failed: "Your profile wasn’t saved. Please try again.",
      offline: "You’re offline. You can save when you’re back online.",
      conflict:
        "Your profile has changed. Keeping the saved profile discards your draft.",
      keep: "Keep saved profile",
      revise: "Revise draft",
      unconfirmed: "Save unconfirmed. Check whether your change was saved.",
      check: "Check save",
      checking: "Checking save…",
      checkOffline:
        "You’re offline. You can check again when you’re back online.",
      missing:
        "There’s no confirmation for this change yet. You can safely retry the same save.",
      repeat: "Retry save",
      confirmed:
        "Your original save is confirmed. This is your current profile.",
      lastKnown: "Last known profile",
      storage:
        "Your browser couldn’t protect this input. Check your available storage.",
    },
  },
});
const insertionRejected = ref(false);
watch([draft, saving], () => {
  insertionRejected.value = false;
});
// Reject line breaks before a single-line input can silently strip them.
function checkInsertion(event: ClipboardEvent | DragEvent) {
  const data =
    "clipboardData" in event ? event.clipboardData : event.dataTransfer;
  if (!data || !/[\r\n]/.test(data.getData("text/plain"))) return;
  event.preventDefault();
  insertionRejected.value = true;
}
function selection({
  player,
  dungeonMaster,
}: {
  player: boolean;
  dungeonMaster: boolean;
}) {
  if (player) return t(dungeonMaster ? "both" : "player");
  return t(dungeonMaster ? "dm" : "none");
}
function submitProfile(event: KeyboardEvent) {
  if (event.isComposing) return;
  event.preventDefault();
  void save();
}
defineEmits<{ back: [] }>();
</script>
<template>
  <main>
    <section>
      <h1 ref="heading" tabindex="-1">{{ t("title") }}</h1>
      <p v-if="isLoading" role="status">{{ t("loading") }}</p>
      <div v-else-if="error" role="alert">
        <p>{{ t("error") }}</p>
        <button type="button" @click="retry()">{{ t("retry") }}</button>
      </div>
      <template v-else-if="profile">
        <p v-if="state === 'storage' && !draft" role="alert">
          {{ t("storage") }}
        </p>
        <form v-if="draft && !blocked" @submit.prevent="save">
          <label for="profile-name">{{ t("name") }} · {{ t("draft") }}</label>
          <input
            id="profile-name"
            ref="field"
            type="text"
            dir="auto"
            autocomplete="off"
            :value="draft.displayName"
            :disabled="saving"
            :aria-invalid="state === 'invalid'"
            :aria-describedby="
              state === 'invalid' ? 'profile-error' : undefined
            "
            @paste="checkInsertion"
            @drop="checkInsertion"
            @input="
              change({ displayName: ($event.target as HTMLInputElement).value })
            "
            @keydown.enter.exact="submitProfile"
          />
          <p v-if="insertionRejected" role="alert">{{ t("multiline") }}</p>
          <p v-if="state === 'invalid'" id="profile-error" role="alert">
            {{ t(state) }}
          </p>
          <ProfileRoles
            class="roles"
            :player="draft.player"
            :dungeon-master="draft.dungeonMaster"
            :disabled="saving"
            :invalid="state === 'invalidRoles'"
            @change="change"
          />
          <p v-if="state === 'failed' || state === 'storage'" role="alert">
            {{ t(state) }}
          </p>
          <p v-if="offline" role="status">{{ t("offline") }}</p>
          <div class="actions">
            <button class="primary" :disabled="saving || offline" type="submit">
              {{ t(saving ? "saving" : state === "failed" ? "retry" : "save") }}
            </button>
            <button
              type="button"
              :disabled="saving"
              @click="
                discardDraft();
                $emit('back');
              "
            >
              {{ t("cancel") }}
            </button>
          </div>
        </form>
        <p v-if="blocked" ref="notice" tabindex="-1" role="alert">
          {{ t(state) }}
        </p>
        <p v-if="state === 'saved'" role="status">{{ t("saved") }}</p>
        <p v-if="state === 'confirmed'" role="status">{{ t("confirmed") }}</p>
        <p v-if="offline && draft?.operation">{{ t("checkOffline") }}</p>
        <dl v-if="!draft || blocked">
          <template v-if="blocked && draft">
            <dt>{{ t(draft.operation ? "submitted" : "draft") }}</dt>
            <dd dir="auto">{{ draft.displayName }}</dd>
            <dd>{{ selection(draft) }}</dd>
          </template>
          <dt>
            {{
              t(draft?.operation ? "lastKnown" : blocked ? "current" : "name")
            }}
          </dt>
          <dd dir="auto">{{ profile.displayName }}</dd>
          <dt v-if="!blocked">{{ t("roles") }}</dt>
          <dd>{{ selection(profile) }}</dd>
        </dl>
      </template>
      <div v-if="!draft || blocked" class="actions">
        <button
          v-if="draft?.operation"
          type="button"
          class="primary"
          :disabled="offline || state === 'checking'"
          @click="reconcile"
        >
          {{
            t(
              state === "checking"
                ? "checking"
                : state === "missing"
                  ? "repeat"
                  : "check",
            )
          }}
        </button>
        <template v-if="state === 'conflict'">
          <button type="button" class="primary" @click="revise">
            {{ t("revise") }}
          </button>
          <button type="button" @click="discardDraft">{{ t("keep") }}</button>
        </template>
        <button
          v-if="profile && !blocked"
          ref="editButton"
          type="button"
          class="primary"
          @click="edit"
        >
          {{ t("edit") }}
        </button>
        <button type="button" class="back" @click="$emit('back')">
          <svg
            aria-hidden="true"
            width="18"
            height="18"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            stroke-width="1.6"
          >
            <path d="M17 10H3m6-6-6 6 6 6" />
          </svg>
          {{ t("back") }}
        </button>
      </div>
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
  overflow-wrap: anywhere;
  padding: clamp(1.25rem, 5vw, 2.5rem);
  border: var(--panel-border);
  background: var(--panel-background);
  border-radius: var(--radius-panel);
  box-shadow: var(--shadow-panel);
}
h1 {
  font: var(--font-title);
  margin: 0;
  letter-spacing: var(--tracking-title);
}
dl {
  margin: 0;
}
dt,
label {
  display: block;
  font: var(--font-label);
  color: var(--color-primary);
  letter-spacing: var(--tracking-label);
  text-transform: uppercase;
  padding-top: var(--space-lg);
  border-top: var(--panel-border);
  margin-top: var(--space-lg);
}
dd {
  margin: var(--space-xs) 0 0;
  font: var(--font-message);
  white-space: pre-wrap;
}
p {
  font: 1rem/1.5 var(--font-ui);
}
[role="status"] {
  color: var(--color-success);
}
input {
  display: block;
  width: 100%;
  min-height: var(--control-height);
  margin-top: var(--space-sm);
  padding: var(--space-sm);
  box-sizing: border-box;
  font: 1rem/1.5 var(--font-ui);
  color: var(--color-text);
  background: var(--color-background);
  border: var(--panel-border);
  border-radius: var(--radius-control);
}
input:focus-visible {
  outline: var(--focus-ring);
  outline-offset: 3px;
}
input[aria-invalid="true"] {
  border-color: var(--color-error);
}
p[role="alert"],
[role="alert"] p {
  color: var(--color-error);
}
button {
  padding: var(--space-sm) var(--space-md);
  border: var(--panel-border);
}
.roles {
  margin-top: var(--space-lg);
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-sm);
  margin-top: var(--space-lg);
}
button:disabled {
  opacity: 0.65;
}
.back {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
}
.primary {
  background: var(--color-primary);
  color: var(--color-background);
  &:enabled:hover {
    background: color-mix(in srgb, var(--color-primary) 78%, var(--color-text));
  }
}
</style>
