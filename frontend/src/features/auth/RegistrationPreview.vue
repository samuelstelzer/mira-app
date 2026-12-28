<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import type { RegistrationResult } from "@/features/auth/registrationPreview";
const props = defineProps<{
  email: string;
  busy: boolean;
  result?: RegistrationResult;
}>();
const emit = defineEmits<{
  request: [];
  back: [];
  edit: [field: "displayName" | "password"];
  check: [event?: SubmitEvent];
}>();
const { t } = useI18n({
  useScope: "local",
  messages: {
    de: {
      title: "Registrieren",
      checking: "Link wird geprüft …",
      invalid: "Link ungültig",
      help: "Du kannst diesen Link nicht verwenden. Fordere einen neuen Link an oder melde dich an.",
      request: "Neuen Link anfordern",
      back: "Zur Anmeldung",
      retry: "Erneut versuchen",
      name: "Anzeigename",
      nameHint: "1 bis 64 Zeichen",
      nameError:
        "Gib einen einzeiligen Namen mit 1 bis 64 Zeichen ohne Steuerzeichen ein.",
      password: "Passwort",
      hint: "8 bis 128 Zeichen. Leerzeichen zählen mit.",
      length: "Wähle ein Passwort mit 8 bis 128 Zeichen.",
      blocked:
        "Dieses Passwort ist häufig oder aus einem Datenleck bekannt. Wähle ein anderes.",
      submit: "Eingaben prüfen",
      working: "Prüfung läuft …",
      checked: "Eingaben geprüft. Kein Konto erstellt.",
      unavailable:
        "Prüfung nicht verfügbar. Prüfe deine Verbindung und versuche es erneut.",
    },
    en: {
      title: "Register",
      checking: "Checking link…",
      invalid: "Invalid link",
      help: "You can’t use this link. Request a new one or sign in.",
      request: "Request a new link",
      back: "Back to sign in",
      retry: "Try again",
      name: "Display name",
      nameHint: "1 to 64 characters",
      nameError:
        "Enter a single line of 1 to 64 characters without control characters.",
      password: "Password",
      hint: "8 to 128 characters. Spaces count.",
      length: "Choose a password with 8 to 128 characters.",
      blocked:
        "This password is common or has appeared in a data breach. Choose another one.",
      submit: "Check details",
      working: "Checking…",
      checked: "Details checked. No account created.",
      unavailable: "Check unavailable. Check your connection and try again.",
    },
  },
});
const errors = computed(() =>
  props.result?.kind === "errors" ? props.result : undefined,
);
const name = ref<HTMLInputElement>();
const password = ref<HTMLInputElement>();
watch(
  () => props.result,
  (value) => {
    if (value?.kind === "preview") name.value?.focus();
    if (value?.kind === "errors")
      (value.nameInvalid ? name : password).value?.focus();
  },
  { flush: "post" },
);
</script>
<template>
  <div :aria-busy="busy">
    <h1>{{ t(result?.kind === "invalid" ? "invalid" : "title") }}</h1>
    <template v-if="result?.kind === 'invalid'">
      <p role="alert">{{ t("help") }}</p>
      <button type="button" class="primary" @click="emit('request')">
        {{ t("request") }}
      </button>
    </template>
    <template v-else-if="email">
      <p class="address">{{ email }}</p>
      <form method="post" novalidate @submit.prevent="emit('check', $event)">
        <div>
          <label for="display-name">{{ t("name") }}</label>
          <input
            id="display-name"
            ref="name"
            @input="emit('edit', 'displayName')"
            name="displayName"
            autocomplete="nickname"
            required
            :disabled="busy"
            :aria-invalid="!!errors?.nameInvalid"
            aria-describedby="name-hint"
          />
          <p id="name-hint" :role="errors?.nameInvalid ? 'alert' : undefined">
            {{ t(errors?.nameInvalid ? "nameError" : "nameHint") }}
          </p>
        </div>
        <div>
          <label for="new-password">{{ t("password") }}</label>
          <input
            id="new-password"
            ref="password"
            @input="emit('edit', 'password')"
            type="password"
            name="password"
            autocomplete="new-password"
            required
            :disabled="busy"
            :aria-invalid="!!errors?.passwordError"
            aria-describedby="password-hint"
          />
          <p
            id="password-hint"
            :role="errors?.passwordError ? 'alert' : undefined"
          >
            {{ t(errors?.passwordError ?? "hint") }}
          </p>
        </div>
        <p v-if="result?.kind === 'checked'" role="status">
          {{ t("checked") }}
        </p>
        <p v-if="result?.kind === 'unavailable'" role="alert">
          {{ t("unavailable") }}
        </p>
        <button type="submit" class="primary" :disabled="busy">
          {{ t(busy ? "working" : "submit") }}
        </button>
      </form>
    </template>
    <template v-else-if="result?.kind === 'unavailable'">
      <p role="alert">{{ t("unavailable") }}</p>
      <button type="button" class="primary" @click="emit('check')">
        {{ t("retry") }}
      </button>
    </template>
    <p v-else role="status">{{ t("checking") }}</p>
    <button type="button" :disabled="busy" @click="emit('back')">
      {{ t("back") }}
    </button>
  </div>
</template>
<style scoped lang="scss">
h1 {
  margin: 0;
  font: var(--font-title);
  font-size: clamp(1.65rem, 6vw, 2.3rem);
  letter-spacing: var(--tracking-title);
}
p {
  font: 1rem/1.45 var(--font-ui);
  margin: var(--space-md) 0 0;
}
.address {
  margin-top: var(--space-xs);
}
form {
  display: grid;
  text-align: start;
  gap: var(--space-lg);
  margin-top: var(--space-xl);
}
label {
  font: var(--font-control);
}
input {
  display: block;
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  margin-top: var(--space-xs);
  min-height: var(--control-height);
  padding: var(--space-sm) var(--space-md);
  font: 1rem/1.5 var(--font-ui);
  color: inherit;
  background: var(--color-shade);
  border: 1px solid
    color-mix(in srgb, var(--color-border) 70%, var(--color-text));
  border-radius: var(--radius-control);
}
form p {
  margin: 0;
}
form div p {
  margin-top: var(--space-xs);
  font-size: 0.9375rem;
}
[role="alert"] {
  color: var(--color-error);
}
input[aria-invalid="true"] {
  border-color: var(--color-error);
}
button {
  width: 100%;
  padding: var(--space-sm) var(--space-md);
  margin-top: var(--space-sm);
}
.primary {
  margin-top: var(--space-lg);
  background: var(--color-primary);
  color: var(--color-background);
  &:enabled:hover {
    background: color-mix(in srgb, var(--color-primary) 78%, var(--color-text));
  }
}
form .primary {
  margin: 0;
}
</style>
