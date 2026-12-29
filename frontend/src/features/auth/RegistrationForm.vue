<script setup lang="ts">
import { computed, ref, onMounted, watch } from "vue";
import { useI18n } from "vue-i18n";
defineEmits<{
  back: [];
  edit: [];
  request: [email: string, language: string];
}>();
const props = defineProps<{
  sending: boolean;
  result?: "missing" | "invalid" | "unavailable" | "uncertain" | "accepted";
}>();
const { t, locale } = useI18n({
  useScope: "local",
  messages: {
    de: {
      title: "Registrieren",
      help: "Fordere einen Link an, um dein Konto einzurichten.",
      email: "E-Mail-Adresse",
      missing: "Gib deine E-Mail-Adresse ein.",
      invalid: "Gib genau eine gültige E-Mail-Adresse ein.",
      accepted:
        "Wenn du dich mit dieser Adresse registrieren kannst, schicken wir dir einen Link. Prüfe auch deinen Spam-Ordner.",
      unavailable:
        "Die Registrierung ist gerade nicht verfügbar. Versuche es später erneut.",
      uncertain:
        "Es ist unklar, ob deine Anfrage angekommen ist. Prüfe dein Postfach oder versuche es später erneut.",
      send: "Link anfordern",
      again: "Erneut anfordern",
      sending: "Anfrage läuft …",
      back: "Zur Anmeldung",
    },
    en: {
      title: "Register",
      help: "Request an email link to set up your account.",
      email: "Email address",
      missing: "Enter your email address.",
      invalid: "Enter one valid email address.",
      accepted:
        "If this address is eligible, we’ll send you a registration link. Check your spam folder too.",
      unavailable: "Registration is currently unavailable. Try again later.",
      uncertain:
        "We couldn’t confirm your request. Check your inbox or try again later.",
      send: "Request link",
      again: "Request again",
      sending: "Sending request…",
      back: "Back to sign in",
    },
  },
});

const invalid = computed(
  () => props.result === "missing" || props.result === "invalid",
);
const field = ref<HTMLInputElement>();
const email = ref("");
onMounted(() => field.value?.focus());
watch(
  () => props.result,
  () => {
    if (invalid.value) field.value?.focus();
  },
  { flush: "post" },
);
</script>
<template>
  <div :aria-busy="sending">
    <h1>{{ t("title") }}</h1>
    <p v-if="!result || invalid">{{ t("help") }}</p>
    <p v-else :role="result === 'accepted' ? 'status' : 'alert'">
      {{ t(result) }}
    </p>
    <form
      method="post"
      novalidate
      @submit.prevent="$emit('request', email, locale)"
    >
      <label
        >{{ t("email") }}
        <input
          ref="field"
          v-model="email"
          name="email"
          type="email"
          autocomplete="email"
          autocapitalize="off"
          spellcheck="false"
          required
          :disabled="sending"
          :aria-invalid="invalid"
          :aria-describedby="invalid ? 'email-error' : undefined"
          @input="$emit('edit')"
        />
      </label>
      <p v-if="invalid && result" id="email-error" role="alert">
        {{ t(result) }}
      </p>
      <button type="submit" :disabled="sending">
        {{ t(sending ? "sending" : result && !invalid ? "again" : "send") }}
      </button>
    </form>
    <button type="button" :disabled="sending" @click="$emit('back')">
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
form {
  display: grid;
  text-align: start;
  gap: var(--space-lg);
  margin-top: var(--space-xl);
}
label {
  display: grid;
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
[role="alert"] {
  color: var(--color-error);
}
form p {
  margin: 0;
}
button {
  width: 100%;
  padding: var(--space-sm) var(--space-md);
  margin-top: var(--space-sm);
}
button[type="submit"] {
  margin: 0;
  background: var(--color-primary);
  color: var(--color-background);
  &:enabled:hover {
    background: color-mix(in srgb, var(--color-primary) 78%, var(--color-text));
  }
}
</style>
