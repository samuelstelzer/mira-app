<script setup lang="ts">
import { computed, ref, watch, onBeforeUnmount } from "vue";
import { useI18n } from "vue-i18n";
import { usePasswordChange } from "@/features/auth/composables/usePasswordChange";
const props = defineProps<{ session: string; covered?: boolean }>();
const emit = defineEmits<{ expired: [] }>();
const { t } = useI18n({
  useScope: "local",
  messages: {
    de: {
      open: "Passwort ändern",
      current: "Aktuelles Passwort",
      next: "Neues Passwort",
      hint: "8 bis 128 Zeichen. Leerzeichen zählen mit. Vermeide häufige oder bekannte unsichere Passwörter.",
      warning:
        "Du bleibst hier angemeldet. In allen anderen Browsern und auf anderen Geräten wirst du abgemeldet. Ungesendete Eingaben können dort verloren gehen. Gespeicherte Änderungen bleiben erhalten.",
      submit: "Neues Passwort speichern",
      sending: "Wird gespeichert …",
      cancel: "Abbrechen",
      changed: "Passwort geändert. Alle anderen Sitzungen sind beendet.",
      incorrect: "Das aktuelle Passwort ist falsch.",
      unchanged: "Das Passwort ist unverändert. Wähle ein anderes.",
      length: "Das neue Passwort muss 8 bis 128 Zeichen lang sein.",
      blocked:
        "Dieses Passwort ist zu häufig oder als unsicher bekannt. Wähle ein anderes.",
      paused: "Zu viele Fehlversuche. Warte noch",
      offline:
        "Du bist offline. Stelle die Verbindung her und sende das Formular erneut.",
      failed:
        "Nichts wurde geändert. Gib beide Passwörter erneut ein und versuche es noch einmal.",
      uncertain:
        "Es ist unklar, ob dein Passwort geändert wurde. Prüfe das neue Passwort durch Anmeldung in einem anderen Browser. Hier angemeldet zu sein bestätigt die Änderung nicht.",
      check: "Zugang erneut prüfen",
      checking: "Zugang wird geprüft …",
    },
    en: {
      open: "Change password",
      current: "Current password",
      next: "New password",
      hint: "8 to 128 characters. Spaces count. Avoid common or compromised passwords.",
      warning:
        "You’ll stay signed in here. You’ll be signed out on all other browsers and devices. You may lose unsent work there. Saved changes will stay in place.",
      submit: "Save new password",
      sending: "Saving…",
      cancel: "Cancel",
      changed: "Password changed. All other sessions have ended.",
      incorrect: "Your current password is incorrect.",
      unchanged: "Your password is unchanged. Choose a different one.",
      length: "Your new password must be 8 to 128 characters long.",
      blocked:
        "This password is common or compromised. Choose a different one.",
      paused: "Too many attempts. Try again in",
      offline: "You’re offline. Reconnect and submit the form again.",
      failed: "Nothing changed. Enter both passwords and try again.",
      uncertain:
        "Your password change is unconfirmed. Try signing in with the new password in another browser. Staying signed in here doesn’t confirm the change.",
      check: "Check access again",
      checking: "Checking access…",
    },
  },
});
const { result, blocked, busy, reviewing, remaining, submit, recheck } =
  usePasswordChange(props.session, () => emit("expired"));
const open = ref(false);
const trigger = ref<HTMLButtonElement>();
const current = ref<HTMLInputElement>();
const next = ref<HTMLInputElement>();
const countdown = computed(
  () =>
    Math.floor(remaining.value / 60) +
    ":" +
    String(remaining.value % 60).padStart(2, "0"),
);
const newError = computed(() =>
  ["blocked", "unchanged", "length"].includes(result.value ?? ""),
);
watch(open, (visible) => (visible ? current : trigger).value?.focus(), {
  flush: "post",
});
watch(result, (value) => {
  if (value === "changed") open.value = false;
});
watch(
  blocked,
  (value) => {
    if (!value) (newError.value ? next : current).value?.focus();
  },
  { flush: "post" },
);
function clearFields() {
  if (current.value) current.value.value = "";
  if (next.value) next.value.value = "";
}
watch(
  [open, () => props.covered],
  ([visible, covered]) => {
    if (!visible || covered) clearFields();
  },
  { flush: "sync" },
);
onBeforeUnmount(clearFields);
function send() {
  if (blocked.value || !current.value || !next.value) return;
  void submit(current.value.value, next.value.value);
  clearFields();
}
</script>
<template>
  <template v-if="!covered">
    <template v-if="!open">
      <slot />
      <p v-if="result === 'changed'" role="status">{{ t(result) }}</p>
      <button
        type="button"
        class="start"
        ref="trigger"
        @click="
          result = undefined;
          open = true;
        "
      >
        {{ t("open") }}
      </button>
    </template>
    <template v-else>
      <h1>{{ t("open") }}</h1>
      <form method="post" @submit.prevent="send" :aria-busy="busy">
        <label
          >{{ t("current")
          }}<input
            name="currentPassword"
            autocomplete="current-password"
            type="password"
            ref="current"
            required
            :disabled="blocked"
            :aria-invalid="result === 'incorrect'"
        /></label>
        <label
          >{{ t("next")
          }}<input
            name="newPassword"
            autocomplete="new-password"
            type="password"
            ref="next"
            required
            :disabled="blocked"
            aria-describedby="rules"
            :aria-invalid="newError"
        /></label>
        <p id="rules">{{ t("hint") }}</p>
        <p class="warning" id="effects">{{ t("warning") }}</p>
        <p v-if="result" role="alert">{{ t(result) }}</p>
        <p v-if="remaining" role="alert">
          {{ t("paused") }}
          <span role="timer" aria-live="off">{{ countdown }}</span>.
        </p>
        <button
          v-if="reviewing"
          type="button"
          :disabled="busy"
          @click="recheck"
        >
          {{ t(busy ? "checking" : "check") }}
        </button>
        <button
          v-else
          type="submit"
          :disabled="blocked"
          aria-describedby="effects"
        >
          {{ t(busy ? "sending" : "submit") }}
        </button>
        <button
          class="cancel"
          type="button"
          :disabled="busy"
          @click="open = false"
        >
          {{ t("cancel") }}
        </button>
      </form>
    </template>
  </template>
</template>
<style scoped lang="scss">
h1 {
  font: var(--font-title);
  font-size: clamp(1.65rem, 6vw, 2.1rem);
  margin: var(--space-md) 0 var(--space-lg);
}
form,
label {
  display: grid;
  text-align: start;
  gap: var(--space-md);
  grid-template-columns: minmax(0, 1fr);
}
label {
  gap: var(--space-xs);
  font: var(--font-control);
}
input {
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  min-height: var(--control-height);
  padding: var(--space-sm) var(--space-md);
  font: 1rem/1.5 var(--font-ui);
  color: inherit;
  background: var(--color-shade);
  border: 1px solid
    color-mix(in srgb, var(--color-border) 70%, var(--color-text));
  border-radius: var(--radius-control);
}
p {
  font: 1rem/1.45 var(--font-ui);
  margin: 0;
}
#rules {
  font-size: 0.94rem;
  margin-top: calc(-1 * var(--space-xs));
}
.warning {
  padding: var(--space-md);
  background: var(--color-shade);
  border-inline-start: 3px solid var(--color-primary);
  border-radius: var(--radius-control);
}
[role="alert"] {
  color: var(--color-error);
}
[role="timer"] {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
[role="status"],
.start {
  margin-top: var(--space-lg);
}
button {
  padding: var(--space-sm) var(--space-md);
  background: var(--color-primary);
  color: var(--color-background);
  &:enabled:hover {
    background: color-mix(in srgb, var(--color-primary) 78%, var(--color-text));
  }
}
.cancel {
  background: transparent;
  color: var(--color-primary);
  &:enabled:hover {
    background: var(--color-hover);
  }
}
</style>
