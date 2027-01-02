<script setup lang="ts">
import type { LevelView } from "./levelViewModel";
import LevelEditor from "./LevelEditor.vue";
import { computed, onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  validPaperText,
  type CharacterDraftViewModel,
  type SavedEntryViewModel,
  type SaveStateViewModel,
} from "./characterDraftViewModel";
import { abilityNames } from "@/features/character-sheet/overview/characterSheetViewModel";

const props = defineProps<{
  draft: CharacterDraftViewModel;
  levels?: LevelView;
  correction?: boolean;
  showScores?: boolean;
  disabled?: boolean;
  complete?: boolean;
  state?: SaveStateViewModel;
  unavailable?: "peer" | "offline" | "refreshing";
  comparison?: SavedEntryViewModel;
}>();
const emit = defineEmits<{
  edit: [draft: CharacterDraftViewModel];
  discard: [];
  save: [];
}>();
const { t } = useI18n({
  useScope: "local",
  messages: {
    de: {
      title: "Figur erfassen",
      name: "Name der Figur",
      missing: "Gib deiner Figur einen Namen.",
      required: "Pflichtfeld",
      scores: "Grundwerte",
      invalidText:
        "Gib die Sprache in einer Zeile mit höchstens 120 Zeichen ein. Entferne ungültige Zeichen.",
      invalidName: "Entferne ungültige Zeichen im Namen.",
      paper: "Angaben vom Papierbogen",
      maximum: "Persönliches TP-Maximum",
      language: "Zusätzliche Sprache",
      paperHint:
        "Beide Angaben sind optional. Du startest mit vollen Trefferpunkten. Die Quelle der Sprache bleibt offen.",
      invalidMaximum:
        "Trage eine positive ganze Zahl ein oder lass das Maximum offen.",
      complete: "Trage alle sechs Werte vor Boni ein.",
      hint: "Trage die Werte vor Boni ein. Unbekannte Werte kannst du frei lassen.",
      status:
        "Dieser Entwurf bleibt nur in diesem Tab. Beim Neuladen oder Schließen geht er verloren.",
      discard: "Entwurf verwerfen",
      save: "Figur speichern",
      selection: "Standard 2024 verwenden",
      source: "Regelsatz · Testpaket C",
      saving: "{name} wird angelegt. Die Bestätigung steht noch aus.",
      unknown:
        "Speicherung unbestätigt. Der Auftrag bleibt gesichert. Eine weitere Anlage ist gesperrt.",
      conflict:
        "In deinem Konto wurde bereits eine Figur gespeichert. Dieser Entwurf bleibt zum Vergleich erhalten und kann die Figur nicht überschreiben.",
      rules:
        "Der gewählte Regelsatz ist nicht verfügbar. Es wurde nichts gespeichert.",
      invalid:
        "Prüfe den Namen und die Grundwerte. Es wurde nichts gespeichert.",
      invalidScore: "Gib eine positive ganze Zahl ein oder lass das Feld leer.",
      peer: "Ein anderer Auftrag ist noch offen. Du kannst erst danach speichern. Dieser Entwurf bleibt nur in diesem Tab und geht beim Neuladen verloren.",
      refreshing:
        "Du kannst weiter eingeben. Speichern ist nach der Kontoprüfung möglich.",
      saved: "Gespeichert für {name}",
      noScores: "Keine Grundwerte eingetragen",
      offline: "Zum Speichern brauchst du eine Verbindung.",
      storage:
        "Der Auftrag konnte im Browser nicht gesichert werden. Es wurde nichts gesendet.",
    },
    en: {
      title: "Enter character",
      name: "Character name",
      missing: "Give your character a name.",
      required: "Required",
      scores: "Base scores",
      invalidText:
        "Enter the language on one line using up to 120 characters. Remove invalid characters.",
      invalidName: "Remove invalid characters from the name.",
      paper: "From the paper sheet",
      maximum: "Personal HP maximum",
      language: "Extra language",
      paperHint:
        "Both fields are optional. You start at full hit points. The source of the language stays unknown.",
      invalidMaximum:
        "Enter a positive whole number or leave the maximum blank.",
      complete: "Enter all six scores before bonuses.",
      hint: "Enter scores before bonuses. Leave unknown scores blank.",
      status:
        "This draft stays in this tab only. Reloading or closing the tab discards it.",
      discard: "Discard draft",
      save: "Save character",
      selection: "Use Standard 2024",
      source: "Rule set · Test package C",
      saving: "Creating {name}. Awaiting confirmation.",
      unknown:
        "Save unconfirmed. Your request is stored. Creating another character is blocked.",
      conflict:
        "A character was already saved in this account. Your draft is available for comparison and cannot overwrite it.",
      rules: "The selected rule set is unavailable. Nothing was saved.",
      invalid: "Check the name and base scores. Nothing was saved.",
      invalidScore: "Enter a positive whole number or leave the field blank.",
      peer: "Another request is pending. You can save once it’s resolved. This draft stays in this tab only and is lost on reload.",
      refreshing:
        "Keep editing while we check the account. Saving will be available after the check.",
      saved: "Saved for {name}",
      noScores: "No base scores recorded",
      offline: "Connect to save your character.",
      storage: "The browser could not store your request. Nothing was sent.",
    },
  },
});
const locked = computed(
  () => props.disabled || props.state === "saving" || props.state === "unknown",
);
const status = computed(() =>
  locked.value || props.state === "conflict"
    ? props.state
    : (props.unavailable ?? props.state),
);
const invalidName = computed(() => !validPaperText(props.draft.name));
const invalidText = computed(
  () =>
    !validPaperText(props.draft.language) ||
    /[\r\n\u2028\u2029]/.test(props.draft.language?.trim() ?? "") ||
    (props.draft.language?.trim().length ?? 0) > 120,
);
const invalidMaximum = computed(() => {
  const value = props.draft.recordedMaximum?.trim();
  return (
    !!value &&
    (!/^\d+$/.test(value) ||
      !Number.isSafeInteger(Number(value)) ||
      Number(value) < 1)
  );
});
const invalid = computed(() =>
  abilityNames.filter((key) => {
    const value = props.draft[key]?.trim();
    return (
      value &&
      (!/^\d+$/.test(value) ||
        !Number.isSafeInteger(Number(value)) ||
        Number(value) < 1)
    );
  }),
);
const name = ref<HTMLInputElement>();
const touched = ref(false);
const missing = computed(() => touched.value && !props.draft.name?.trim());
onMounted(() => name.value?.focus());
function choose(event: Event) {
  if (event.target instanceof HTMLInputElement)
    emit("edit", { ...props.draft, rules: event.target.checked });
}
function edit(
  field: Exclude<keyof CharacterDraftViewModel, "rules">,
  event: Event,
) {
  if (event.target instanceof HTMLInputElement)
    emit("edit", { ...props.draft, [field]: event.target.value });
}
</script>

<template>
  <component :is="correction ? 'div' : 'main'" class="editor">
    <section>
      <slot name="heading" />
      <template v-if="!correction">
        <h1>{{ t("title") }}</h1>
        <label for="character-name"
          >{{ t("name") }} <span>{{ t("required") }}</span></label
        >
        <input
          ref="name"
          :disabled="locked"
          id="character-name"
          autocomplete="off"
          required
          :value="draft.name"
          :aria-invalid="missing || invalidName"
          :aria-describedby="missing ? 'name-error' : undefined"
          @input="edit('name', $event)"
          @blur="touched = true"
          @keydown.enter="touched = true"
        />
        <p
          id="name-error"
          :class="{ reserved: !missing }"
          :role="missing ? 'alert' : undefined"
        >
          {{ t("missing") }}
        </p>
        <p v-if="invalidName" role="alert">{{ t("invalidName") }}</p>
      </template>
      <template v-if="!correction || showScores"
        ><h2 id="base-scores">{{ t("scores") }}</h2>
        <p id="score-help">{{ t(complete ? "complete" : "hint") }}</p>
        <div
          class="scores"
          role="group"
          aria-labelledby="base-scores"
          aria-describedby="score-help"
        >
          <label v-for="ability in abilityNames" :key="ability"
            >{{ t("ability." + ability + ".label") }}
            <input
              autocomplete="off"
              inputmode="numeric"
              :aria-invalid="invalid.includes(ability)"
              :disabled="locked"
              :value="draft[ability]"
              @input="edit(ability, $event)"
            />
          </label>
        </div>
        <p v-if="invalid.length" role="alert">
          {{ t("invalidScore") }}
        </p> </template
      ><slot v-if="correction" />
      <template v-else>
        <label class="choice"
          ><input
            type="checkbox"
            :checked="draft.rules"
            :disabled="locked"
            @change="choose"
          />
          <span
            >{{ t("selection") }}<small>{{ t("source") }}</small></span
          ></label
        >
        <template v-if="draft.rules">
          <h2>{{ t("paper") }}</h2>
          <p id="paper-hint">{{ t("paperHint") }}</p>
          <label
            >{{ t("maximum")
            }}<input
              :value="draft.recordedMaximum"
              inputmode="numeric"
              autocomplete="off"
              :disabled="locked"
              :aria-invalid="invalidMaximum"
              :aria-describedby="invalidMaximum ? 'paper-error' : 'paper-hint'"
              @input="edit('recordedMaximum', $event)"
          /></label>
          <p v-if="invalidMaximum" id="paper-error" role="alert">
            {{ t("invalidMaximum") }}
          </p>
          <label
            >{{ t("language")
            }}<input
              :value="draft.language"
              maxlength="120"
              :disabled="locked"
              autocomplete="off"
              :aria-invalid="invalidText"
              :aria-describedby="
                invalidText ? 'paper-text-error' : 'paper-hint'
              "
              @input="edit('language', $event)"
          /></label>
          <p v-if="invalidText" id="paper-text-error" role="alert">
            {{ t("invalidText") }}
          </p>
        </template>
        <LevelEditor
          v-if="levels && draft.rules"
          :rows="draft.levels ?? []"
          :view="levels"
          :hidden-preview="
            state === 'invalid' || state === 'rules' || state === 'conflict'
          "
          :disabled="locked"
          first
          @edit="$emit('edit', { ...draft, levels: $event })"
        />

        <footer>
          <p v-if="status" :role="locked ? 'status' : 'alert'">
            {{ t(status, { name: draft.name }) }}
          </p>
          <p v-else>{{ t("status") }}</p>
          <div v-if="state === 'conflict' && comparison" class="comparison">
            <h2>{{ t("saved", { name: comparison.name }) }}</h2>
            <p v-if="!Object.keys(comparison.baseAbilities).length">
              {{ t("noScores") }}
            </p>
            <template v-for="key in abilityNames" :key="key">
              <p v-if="comparison.baseAbilities[key] !== undefined">
                {{ t("ability." + key + ".label") }}
                {{ comparison.baseAbilities[key] }}
              </p>
            </template>
          </div>
          <button type="button" :disabled="locked" @click="$emit('discard')">
            {{ t("discard") }}
          </button>
          <button
            type="button"
            class="save"
            :disabled="
              locked ||
              state === 'conflict' ||
              status === 'peer' ||
              status === 'refreshing' ||
              status === 'offline' ||
              !draft.name?.trim() ||
              !draft.rules ||
              (!!draft.levels?.length && !levels?.preview) ||
              invalidName ||
              invalidText ||
              invalidMaximum ||
              invalid.length > 0
            "
            @click="$emit('save')"
          >
            {{ t("save") }}
          </button>
        </footer>
      </template>
    </section>
  </component>
</template>

<style scoped lang="scss">
.editor {
  padding: clamp(1rem, 5dvh, 4rem) var(--page-gutter) var(--space-md);
}
section {
  max-width: 38rem;
  margin: auto;
  padding: clamp(1rem, 4vw, 2rem);
  background: var(--panel-background);
  border: var(--panel-border);
  border-radius: var(--radius-panel);
  box-shadow: var(--shadow-panel);
  overflow-wrap: anywhere;
}
h1 {
  font: var(--font-title);
  margin: 0 0 var(--space-lg);
}
h2 {
  font: var(--font-message);
  color: var(--color-primary);
  margin: var(--space-lg) 0 var(--space-xs);
}
p {
  font: 0.9375rem/1.5 var(--font-ui);
  margin: 0;
}
label {
  font: var(--font-control);
  display: block;
}
span {
  font: var(--font-small);
  margin-left: var(--space-xs);
  color: var(--color-primary);
}
input {
  display: block;
  box-sizing: border-box;
  width: 100%;
  min-height: var(--control-height);
  margin-top: var(--space-xs);
  padding: var(--space-xs) var(--space-sm);
  font: 1rem/1.4 var(--font-ui);
  color: inherit;
  background: var(--color-background);
  border: var(--panel-border);
  border-radius: var(--radius-control);
}
[aria-invalid="true"] {
  border-color: var(--color-error);
}
/* A blur error must not move the control under the pointer. */
.reserved {
  visibility: hidden;
}
#base-scores {
  margin-top: var(--space-xs);
}
#name-error,
[role="alert"] {
  margin-top: var(--space-xs);
  color: var(--color-error);
}
.scores {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--space-md);
  margin-top: var(--space-md);
}
@media (max-width: 32rem) {
  .scores {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    column-gap: var(--space-sm);
  }
}
.scores label {
  display: flex;
  flex-direction: column;
  justify-content: end;
}
.scores input {
  font: 1.5rem/1.2 var(--font-body);
  text-align: center;
}
footer {
  margin-top: var(--space-lg);
  border-top: var(--panel-border);
  padding-top: var(--space-md);
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-md);
  align-items: center;
}
.comparison {
  flex: 1 1 100%;
}
.comparison h2 {
  margin-top: 0;
}
footer p {
  flex: 1 1 100%;
  font: var(--font-small);
}
button {
  padding: var(--space-sm) var(--space-md);
  border: 1px solid currentColor;
  overflow-wrap: anywhere;
}
.choice {
  margin-top: var(--space-md);
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  min-height: var(--control-height);
  cursor: pointer;
}
.choice input {
  width: 1.2rem;
  height: 1.2rem;
  min-height: 0;
  flex: none;
  margin: 0;
  accent-color: var(--color-primary);
}
.choice span {
  margin: 0;
  font: var(--font-control);
  color: inherit;
}
small {
  display: block;
  color: var(--color-primary);
  font: var(--font-small);
}
.save {
  background: var(--color-primary);
  color: var(--color-background);
  border-color: transparent;
  margin-left: auto;
}
button:disabled {
  opacity: 0.6;
}
@media (max-width: 32rem) {
  button {
    width: 100%;
  }
}
</style>
