<script setup lang="ts">
import { computed, ref, watch, onUnmounted } from "vue";
import { useI18n } from "vue-i18n";
import type { RegistrationLink } from "@/features/auth/registrationPreview";
import RegistrationPreview from "./RegistrationPreview.vue";
import RegistrationForm from "./RegistrationForm.vue";
import { useRegistrationPreview } from "@/features/auth/composables/useRegistrationPreview";
import { useRegistration } from "@/features/auth/composables/useRegistration";
import { useSignIn } from "@/features/auth/composables/useSignIn";
const { t } = useI18n({
  useScope: "local",
  messages: {
    de: {
      leave: "Diesen Browser abmelden",
      confirm: "Trotzdem abmelden?",
      loss: "Offene Eingaben in allen Tabs gehen verloren. Mira stoppt automatische Wiederholungen. Manche Änderungen sind möglicherweise bereits gespeichert.",
      cancel: "Abbrechen",
      proceed: "Trotzdem abmelden",
      locked: "Browser gesperrt",
      pending:
        "Die Abmeldung ist noch nicht bestätigt. Deine Sitzung auf dem Server kann weiterhin gültig sein. Deine Eingaben bleiben bis zur Bestätigung verborgen.",
      retryExit: "Abmeldung erneut versuchen",
      ending: "Abmeldung läuft …",
      storage:
        "Mira kann die Sperre nicht prüfen. Erlaube den Zugriff auf den Browserspeicher und lade die Seite neu.",
      welcome: "Willkommen zurück",
      register: "Registrieren",
      authenticated: "Angemeldet",
      created: "Konto erstellt",
      otherSession:
        "In diesem Browser ist bereits eine Sitzung aktiv. Melde dich zuerst ab und dann mit deinem neuen Passwort an.",
      leaveFirst:
        "Melde dich in diesem Browser ab, um mit der Registrierung fortzufahren.",
      confirmed: "Du bist in diesem Browser angemeldet.",
      email: "E-Mail-Adresse",
      password: "Passwort",
      submit: "Anmelden",
      sending: "Anmeldung läuft …",
      checking: "Anmeldung wird geprüft …",
      invalid: "E-Mail-Adresse oder Passwort ist falsch.",
      unconfirmed:
        "Wir konnten deine Anmeldung nicht bestätigen. Bitte melde dich erneut an.",
      paused: "Anmeldung pausiert. Bitte warte noch",
      failure: "Anmeldung nicht verfügbar",
      cleanup:
        "Mira konnte die Daten der letzten Sitzung nicht vollständig löschen. Erlaube den Zugriff auf den Browserspeicher und versuche es erneut.",
      unavailable:
        "Wir konnten die Anmeldung nicht prüfen. Überprüfe deine Verbindung und versuche es erneut.",
      recheck: "Anmeldung erneut prüfen",
      retry: "Erneut versuchen",
    },
    en: {
      leave: "Sign out on this browser",
      confirm: "Sign out anyway?",
      loss: "You’ll lose unfinished input in all tabs. Mira will stop automatic retries. Some changes may already have been saved.",
      cancel: "Cancel",
      proceed: "Sign out anyway",
      locked: "Browser locked",
      pending:
        "Sign-out hasn’t been confirmed. Your session may still be active on the server. Your input will stay hidden until sign-out is confirmed.",
      retryExit: "Retry sign-out",
      ending: "Signing out…",
      storage:
        "Mira can’t check the lock. Allow browser storage and reload this page.",
      welcome: "Welcome back",
      register: "Register",
      authenticated: "Signed in",
      created: "Account created",
      otherSession:
        "This browser already has an active session. Sign out first, then sign in with your new password.",
      leaveFirst: "Sign out on this browser to continue registration.",
      confirmed: "You’re signed in on this browser.",
      email: "Email address",
      password: "Password",
      submit: "Sign in",
      sending: "Signing in…",
      checking: "Checking sign-in…",
      invalid: "Incorrect email address or password.",
      unconfirmed: "We couldn’t confirm your sign-in. Please sign in again.",
      paused: "Sign-in paused. Try again in",
      failure: "Sign-in unavailable",
      cleanup:
        "Mira couldn’t clear all data from the previous session. Allow access to browser storage and try again.",
      unavailable:
        "We couldn’t check your sign-in. Check your connection and try again.",
      recheck: "Check sign-in again",
      retry: "Try again",
    },
  },
});
const props = defineProps<{
  registration?: RegistrationLink;
  cleanupProblem?: boolean;
}>();
const emit = defineEmits<{
  signedOut: [];
  remember: [reference: string];
  dismiss: [];
}>();
const {
  pending,
  ending,
  warning,
  signOut,
  retryExit,
  storageError,
  authenticated,
  error,
  cleanupFailed,
  busy,
  sending,
  message,
  remaining,
  editAddress,
  submit,
  retry,
} = useSignIn(() => {
  if (outcome.value === "created") emit("dismiss");
  emit("signedOut");
});
const failureMessage = computed(() =>
  t(cleanupFailed.value || props.cleanupProblem ? "cleanup" : "unavailable"),
);
const outcome = ref<"created" | "signed-in" | "uncertain">();
const recovery = computed(() =>
  outcome.value === "signed-in" ? "created" : outcome.value,
);
watch([authenticated, outcome], ([session, result]) => {
  if (session && result && result !== "created") {
    outcome.value = undefined;
    emit("dismiss");
  }
});
const {
  email: boundEmail,
  busy: checking,
  result: preview,
  edit,
  check,
} = useRegistrationPreview(
  () =>
    !outcome.value &&
    authenticated.value === false &&
    !error.value &&
    !storageError.value &&
    !pending.value
      ? props.registration
      : undefined,
  (reference) => emit("remember", reference),
  (result) => {
    outcome.value = result;
    void retry();
  },
);
function checkRegistration(event?: SubmitEvent) {
  if (!event) return void check();
  const form = new FormData(event.currentTarget as HTMLFormElement);
  void check({
    displayName: String(form.get("displayName")),
    password: String(form.get("password")),
  });
}
const registering = ref(false);
const {
  result: linkResult,
  sending: requesting,
  submit: requestLink,
} = useRegistration();
function openRegistration() {
  message.value = undefined;
  linkResult.value = undefined;
  registering.value = true;
}
const username = ref<HTMLInputElement>();
watch(
  () => registering.value || Boolean(props.registration),
  (show) => {
    if (!show) username.value?.focus();
  },
  { flush: "post" },
);
const accountSession = computed(
  () =>
    !props.registration &&
    !storageError.value &&
    !pending.value &&
    authenticated.value,
);
// A reconnect alone must not tear down the current sheet. A background
// tab, however, stays covered until a successful check after its return.
const covered = ref(document.hidden);
function visibility() {
  if (document.hidden) covered.value = true;
}
watch([busy, error], ([loading, failure]) => {
  if (!document.hidden && !loading && !failure) covered.value = false;
});
document.addEventListener("visibilitychange", visibility);
onUnmounted(() => document.removeEventListener("visibilitychange", visibility));
const cancel = ref<HTMLButtonElement>();
watch(authenticated, (session) => {
  if (warning.value !== session) warning.value = undefined;
});
const leave = ref<HTMLButtonElement>();
const retryButton = ref<HTMLButtonElement>();
watch(warning, (value) => (value ? cancel : leave).value?.focus(), {
  flush: "post",
});
watch(
  ending,
  (value) => {
    if (!value) retryButton.value?.focus();
  },
  { flush: "post" },
);
const passwordField = ref<HTMLInputElement>();
watch(
  message,
  (reason) => {
    if (reason) passwordField.value?.focus();
  },
  { flush: "post" },
);
const countdown = computed(
  () =>
    Math.floor(remaining.value / 60) +
    ":" +
    String(remaining.value % 60).padStart(2, "0"),
);
function signIn(e: SubmitEvent) {
  const form = e.currentTarget as HTMLFormElement;
  const input = form.elements.namedItem("password") as HTMLInputElement;
  const email = form.elements.namedItem("email") as HTMLInputElement;
  void submit(email.value, input.value);
  input.value = "";
}
</script>
<template>
  <div v-if="$slots.account && accountSession" :hidden="!!warning">
    <aside v-if="(error || cleanupProblem) && !covered" class="check-failed">
      <p role="alert">{{ failureMessage }}</p>
      <button type="button" class="leave" :disabled="busy" @click="retry">
        {{ t("recheck") }}
      </button>
    </aside>
    <slot
      name="account"
      :session="accountSession"
      :covered="covered"
      :recheck="retry"
    />
    <footer v-if="!covered">
      <button
        type="button"
        class="leave"
        ref="leave"
        @click="signOut(accountSession)"
      >
        {{ t("leave") }}
      </button>
    </footer>
  </div>
  <main v-if="!$slots.account || !accountSession || covered || warning">
    <section :aria-busy="busy">
      <svg
        class="sky"
        aria-hidden="true"
        viewBox="0 0 320 88"
        fill="none"
        stroke="currentColor"
        stroke-linejoin="round"
        stroke-linecap="round"
      >
        <g opacity=".55">
          <path
            d="M1 73h318M54 68l24-12 11 5 38-25 16 15 13-7 32 19 36-17 42 22"
          />
          <path
            d="M88 68l39-32-14 19 14-7 9 10 7-7m45 12 23-5 13-12 12 14m-50 13-30-13-34 13"
          />
          <path d="M22 73v-7m276 7v-7m-258 7v-3m240 3v-3" />
        </g>
        <path
          d="M165 6a20 20 0 1 0 18 29A21 21 0 0 1 165 6Z"
          fill="currentColor"
        />
        <path
          d="M202 17q0 7 6 7-6 0-6 7 0-7-6-7 6 0 6-7Zm-99 4q0 5 5 5-5 0-5 5 0-5-5-5 5 0 5-5Z"
        />
        <path
          d="M71 41h.5m60-26h.5m48 2h.5m55 10h.5m9 15h.5"
          stroke-width="2.5"
        />
        <path d="M153 73l7-7 7 7-7 7Z" fill="var(--color-surface)" />
      </svg>
      <template v-if="storageError">
        <h1>{{ t("locked") }}</h1>
        <p role="alert">{{ t("storage") }}</p>
      </template>
      <template v-else-if="pending">
        <h1>{{ t("locked") }}</h1>
        <p role="alert">{{ t("pending") }}</p>
        <button
          type="button"
          ref="retryButton"
          :disabled="ending"
          @click="retryExit"
        >
          {{ t(ending ? "ending" : "retryExit") }}
        </button>
      </template>
      <template v-else-if="warning">
        <h1>{{ t("confirm") }}</h1>
        <p id="loss" role="alert">{{ t("loss") }}</p>
        <button
          type="button"
          ref="cancel"
          aria-describedby="loss"
          @click="warning = undefined"
        >
          {{ t("cancel") }}
        </button>
        <button type="button" class="proceed" @click="signOut(warning)">
          {{ t("proceed") }}
        </button>
      </template>
      <template v-else-if="error">
        <h1>{{ t("failure") }}</h1>
        <p role="alert">{{ failureMessage }}</p>
        <button type="button" :disabled="busy" @click="retry">
          {{ t("retry") }}
        </button>
        <button
          v-if="authenticated"
          class="register"
          type="button"
          ref="leave"
          @click="signOut(authenticated)"
        >
          {{ t("leave") }}
        </button>
      </template>
      <RegistrationPreview
        v-else-if="authenticated === false && registration"
        :email="boundEmail"
        :busy="checking || busy"
        :result="recovery ? (busy ? undefined : { kind: recovery }) : preview"
        @check="outcome ? (outcome = undefined) : checkRegistration($event)"
        @edit="edit"
        @back="
          outcome = undefined;
          emit('dismiss');
        "
        @request="
          outcome = undefined;
          emit('dismiss');
          openRegistration();
        "
      />
      <RegistrationForm
        :sending="requesting"
        :result="linkResult"
        @edit="linkResult = undefined"
        @request="requestLink"
        v-else-if="authenticated === false && registering"
        @back="registering = false"
      />
      <template v-else-if="authenticated === false">
        <h1>{{ t("welcome") }}</h1>
        <form method="post" @submit.prevent="signIn">
          <label
            >{{ t("email")
            }}<input
              type="email"
              name="email"
              autocomplete="username"
              ref="username"
              required
              autocapitalize="off"
              spellcheck="false"
              @input="editAddress"
              :disabled="busy"
          /></label>
          <label
            >{{ t("password")
            }}<input
              type="password"
              ref="passwordField"
              name="password"
              autocomplete="current-password"
              required
              :disabled="busy"
          /></label>
          <p v-if="message" role="alert">{{ t(message) }}</p>
          <p v-if="remaining" role="alert">
            {{ t("paused") }}
            <span role="timer" aria-live="off">{{ countdown }}</span>.
          </p>
          <button type="submit" :disabled="busy || remaining > 0">
            {{ t(sending ? "sending" : "submit") }}
          </button>
        </form>
        <button
          type="button"
          class="register"
          :disabled="busy"
          @click="openRegistration"
        >
          {{ t("register") }}
        </button>
      </template>
      <template v-else-if="authenticated && !covered && !busy">
        <h1>{{ t(outcome === "created" ? "created" : "authenticated") }}</h1>
        <p role="status">
          {{
            t(
              outcome === "created"
                ? "otherSession"
                : registration
                  ? "leaveFirst"
                  : "confirmed",
            )
          }}
        </p>
        <button type="button" ref="leave" @click="signOut(authenticated)">
          {{ t("leave") }}
        </button>
      </template>
      <p v-else role="status">{{ t("checking") }}</p>
    </section>
  </main>
</template>

<style scoped lang="scss">
.check-failed {
  text-align: center;
  padding: 0 var(--page-gutter);
}
footer {
  text-align: center;
  padding: 0 var(--page-gutter) var(--space-xl);
}
button.leave {
  width: auto;
  background: transparent;
  color: var(--color-primary);
  border: var(--panel-border);
  &:enabled:hover {
    background: var(--color-hover);
  }
}
main {
  display: grid;
  justify-items: center;
  padding: clamp(2rem, 10dvh, 7rem) var(--page-gutter) var(--space-xl);
}
section {
  box-sizing: border-box;
  width: min(100%, 27rem);
  min-width: 0;
  padding: clamp(1.25rem, 5vw, 2.5rem);
  background: var(--panel-background);
  border: var(--panel-border);
  border-radius: var(--radius-panel);
  box-shadow: var(--shadow-panel);
  text-align: center;
  overflow-wrap: anywhere;
}
.sky {
  display: block;
  width: 100%;
  color: var(--color-primary);
  margin-bottom: var(--space-md);
}
h1 {
  margin: 0;
  font: var(--font-title);
  font-size: clamp(1.65rem, 6vw, 2.3rem);
  letter-spacing: var(--tracking-title);
}
form {
  margin-top: var(--space-xl);
  display: grid;
  gap: var(--space-lg);
  text-align: start;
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
button {
  width: 100%;
  padding: var(--space-sm) var(--space-md);
  background: var(--color-primary);
  color: var(--color-background);
  &:enabled:hover {
    background: color-mix(in srgb, var(--color-primary) 78%, var(--color-text));
  }
}
button.register {
  margin-top: var(--space-sm);
  color: var(--color-primary);
  background: transparent;
  &:enabled:hover {
    background: var(--color-hover);
  }
}
p {
  margin: var(--space-lg) 0 0;
  font: 1rem/1.45 var(--font-ui);
}
p + button {
  margin-top: var(--space-lg);
}
.proceed {
  margin-top: var(--space-md);
  background: transparent;
  color: var(--color-primary);
  border: 1px solid currentColor;
  &:enabled:hover {
    background: var(--color-shade);
  }
}
form p,
form button {
  margin: 0;
}
form [role="alert"] {
  color: var(--color-error);
}
[role="timer"] {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
</style>
