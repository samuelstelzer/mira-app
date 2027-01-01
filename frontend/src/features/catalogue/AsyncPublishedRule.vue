<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { usePublishedRule } from "@/features/catalogue/composables/usePublishedRule";
import { useReadingLanguageStore } from "@/features/catalogue/composables/useReadingLanguageStore";
import PublishedRuleDetail from "./PublishedRuleDetail.vue";

const props = defineProps<{
  id: string;
  fromSearch?: boolean;
  catalogue?: boolean;
  fromCategory?: boolean;
  previousVariant?: boolean;
  readingTop?: number;
  readingId?: string;
}>();
const emit = defineEmits<{
  back: [];
  results: [];
  variant: [id: string, top: number];
}>();
let readingTop = 0;
function switchTo(id: string) {
  if (!switching.value || target.value !== id) readingTop = scrollY;
  choose(id);
}
const { data, error, failure, isLoading, retry, switching, choose, target } =
  usePublishedRule(
    () => props.id,
    (id) => emit("variant", id, readingTop),
    props.catalogue,
  );

const back = ref<HTMLButtonElement>();
const offline = ref(!navigator.onLine);
function connection() {
  offline.value = !navigator.onLine;
}
onMounted(() => {
  back.value?.focus({ preventScroll: true });
  addEventListener("offline", connection);
  addEventListener("online", connection);
});
onUnmounted(() => {
  removeEventListener("offline", connection);
  removeEventListener("online", connection);
});
const { t, locale } = useI18n({
  useScope: "local",
  messages: {
    de: {
      category: "Zurück zur Kategorie",
      spells: "Zur Zauberliste",
      catalogue: "Zum Nachschlagewerk",
      back: "Zurück zu den Treffern",
      previous: "Zurück zur vorigen Variante",
      language: "Lesesprache",
      variants: "Weitere Varianten",
      changeFailed: "Wechsel zu {name} ({edition}) fehlgeschlagen.",
      start: "Zur Namenssuche",
      loading: "Regel wird geladen …",
      network: "Die Regel konnte nicht geladen werden.",
      contract: "Die Antwort passt nicht zur gewählten Regel.",
      integrity: "Ein erforderlicher Regelverweis ist ungültig.",
      unavailable: "Diese Regel ist nicht verfügbar.",
      retry: "Erneut versuchen",
      offline: "Verbindung unterbrochen. Die geladene Regel bleibt lesbar.",
      cached:
        "Aktualisierung fehlgeschlagen. Du siehst die zuletzt geladene Fassung.",
    },
    en: {
      category: "Back to category",
      spells: "Back to spells",
      catalogue: "Go to compendium",
      back: "Back to results",
      previous: "Back to previous variant",
      language: "Reading language",
      variants: "Related variants",
      changeFailed: "Could not switch to {name} ({edition}).",
      start: "Go to name search",
      loading: "Loading rule …",
      network: "Could not load this rule.",
      contract: "The response does not match the selected rule.",
      integrity: "A required rule reference is invalid.",
      unavailable: "This rule is unavailable.",
      retry: "Try again",
      offline: "Connection lost. You can still read the loaded rule.",
      cached:
        "Could not refresh this rule. You’re reading the last loaded version.",
    },
  },
});
const languages = useReadingLanguageStore();
const language = ref(
  languages.choices.get(props.readingId ?? "") ??
    (locale.value === "en" ? "en" : "de"),
);
watch(language, (code) => {
  if (props.readingId) languages.choices.set(props.readingId, code);
});
const candidate = computed(() =>
  data.value?.related?.find((item) => item.id === target.value),
);
const returnLabel = computed(() =>
  props.catalogue
    ? props.fromCategory
      ? "category"
      : "catalogue"
    : props.fromSearch
      ? "back"
      : "start",
);
const navigation = ref<HTMLElement>();
const switchError = ref<HTMLElement>();
const retrySwitch = ref<HTMLButtonElement>();
watch(
  switchError,
  (message) => {
    if (!message) return;
    // A disabled choice can drop focus to the body while loading.
    const active = document.activeElement;
    if (active !== document.body && !navigation.value?.contains(active)) return;
    (retrySwitch.value ?? message).focus();
  },
  { flush: "post" },
);
watch(
  [data, isLoading],
  ([rule, loading]) => {
    if (!rule || loading || switching.value) return;
    if (props.readingTop !== undefined) {
      navigation.value?.querySelector("button")?.focus({ preventScroll: true });
      scrollTo(0, props.readingTop);
    } else back.value?.focus({ preventScroll: true });
  },
  { flush: "post" },
);
</script>
<template>
  <main>
    <div class="returns">
      <button ref="back" class="back" type="button" @click="$emit('back')">
        <span aria-hidden="true">←</span>
        {{ t(previousVariant ? "previous" : returnLabel) }}
      </button>
      <button
        v-if="(fromSearch || fromCategory) && previousVariant"
        type="button"
        @click="$emit('results')"
      >
        <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
          <path d="M2 5h2m3 0h11M2 10h2m3 0h11M2 15h2m3 0h11" />
        </svg>
        {{
          t(fromCategory && data?.category === "spell" ? "spells" : returnLabel)
        }}
      </button>
    </div>
    <template v-if="data">
      <p v-if="offline && (switching || !error)" role="status">
        {{ t("offline") }}
      </p>
      <div class="language" role="group" :aria-label="t('language')">
        <span>{{ t("language") }}</span>
        <button
          v-for="code in ['de', 'en'] as const"
          :key="code"
          type="button"
          :lang="code"
          :aria-pressed="language === code"
          @click="language = code"
        >
          {{ code === "de" ? "Deutsch" : "English" }}
        </button>
      </div>
      <PublishedRuleDetail :key="data.id" :rule="data" :language="language" />
      <nav
        v-if="data.related?.length"
        ref="navigation"
        aria-labelledby="related"
      >
        <h2 id="related">{{ t("variants") }}</h2>
        <button
          v-for="variant in data.related"
          :key="variant.id"
          type="button"
          class="variant"
          :disabled="isLoading"
          @click="switchTo(variant.id)"
        >
          <span>
            <span v-if="variant[language]" :lang="language">{{
              variant[language]
            }}</span>
            <span v-else-if="variant.de" lang="de">DE · {{ variant.de }}</span>
            <span v-else lang="en">EN · {{ variant.en }}</span>
            <small
              >{{ variant.edition
              }}<template v-if="variant.source">
                · <span lang="en">{{ variant.source }}</span></template
              ></small
            >
          </span>
          <span aria-hidden="true">→</span>
        </button>
        <p v-if="switching && isLoading" role="status">{{ t("loading") }}</p>
        <template v-else-if="error && candidate">
          <p ref="switchError" role="alert" tabindex="-1">
            {{
              t("changeFailed", {
                name: candidate[language] ?? candidate.de ?? candidate.en,
                edition: candidate.edition,
              })
            }}
            {{ t(failure) }}
          </p>
          <button
            v-if="failure !== 'unavailable'"
            ref="retrySwitch"
            type="button"
            @click="retry"
          >
            {{ t("retry") }}
          </button>
        </template>
      </nav>
    </template>
    <p v-if="!switching && isLoading" role="status">{{ t("loading") }}</p>
    <template v-else-if="!switching && error">
      <p role="alert">
        {{ t(data ? "cached" : failure) }}
      </p>
      <button v-if="failure !== 'unavailable'" type="button" @click="retry">
        {{ t("retry") }}
      </button>
    </template>
  </main>
</template>
<style scoped lang="scss">
main {
  max-width: 42rem;
  margin: auto;
  padding: var(--space-md) var(--page-gutter) var(--space-xl);
  overflow-wrap: anywhere;
  font: var(--font-message);
}
.returns {
  display: flex;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0 var(--space-md);
  margin-bottom: var(--space-sm);
}
.returns button {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  padding: 0;
}
.returns svg {
  stroke: currentColor;
  stroke-width: 1.6;
}
.back span {
  font-size: 1.4rem;
}
.language,
.variant {
  display: flex;
  align-items: center;
  gap: var(--space-xs);
}
.language {
  flex-wrap: wrap;
  font: var(--font-control);
  margin-bottom: var(--space-md);
}
.language span {
  margin-right: auto;
}
.language button {
  padding: 0 var(--space-sm);
}
.language [aria-pressed="true"] {
  background: var(--panel-background);
  box-shadow: inset 0 0 0 2px currentColor;
}
h2 {
  font: var(--font-label);
  color: var(--color-accent);
  margin: var(--space-lg) 0 var(--space-sm);
}
.variant {
  width: 100%;
  justify-content: space-between;
  text-align: left;
  border: var(--panel-border);
  background: var(--panel-background);
  padding: var(--space-sm) var(--space-md);
}
.variant small {
  display: block;
  font: var(--font-control);
  color: var(--color-accent);
}
.variant > span:last-child {
  font-size: 1.4rem;
}
[role="alert"] {
  color: var(--color-error);
}
[role="status"] {
  color: var(--color-warning);
}
</style>
