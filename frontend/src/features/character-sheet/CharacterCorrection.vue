<script setup lang="ts">
import { useI18n } from "vue-i18n";
import CharacterEditor from "./CharacterEditor.vue";
import { abilityNames } from "@/features/character-sheet/overview/characterSheetViewModel";
import type {
  ScoreDraft,
  CorrectionDraft,
  ScorePreview,
} from "./correctionViewModel";
defineProps<{
  draft?: CorrectionDraft;
  locked: boolean;
  complete: boolean;
  blocked?: boolean;
  status?: string;
  stale: boolean;
  preview?: ScorePreview;
  current: ScoreDraft;
  canSubmit: boolean;
}>();
defineEmits<{
  begin: [];
  edit: [fields: ScoreDraft];
  discard: [];
  submit: [];
  retry: [];
}>();
const { t } = useI18n({
  useScope: "local",
  messages: {
    de: {
      edit: "Grundwerte korrigieren",
      title: "Figur bearbeiten",
      preview: "Vorschau",
      saved: "Änderung gespeichert.",
      discard: "Entwurf verwerfen",
      confirm: "Korrektur speichern",
      invalid:
        "Korrektur abgelehnt. Prüfe die Grundwerte und verbleibenden Trefferpunkte.",
      conflict:
        "Der gespeicherte Bogen hat sich geändert. Die Korrektur wurde nicht angewendet.",
      saving: "Speicherung läuft. Die Vorschau ist noch nicht bestätigt.",
      unknown:
        "Speicherung unbestätigt. Mira prüft denselben Auftrag nach dem Abruf erneut.",
      retry: "Stand prüfen",
      storage:
        "Der Browserspeicher ist nicht verfügbar. Prüfe den lokalen Entwurf.",
      blocked: "Speichern ist erst nach erfolgreichem Abruf möglich.",
      level: "Stufe {level}",
      background: "Hintergrund",
      species: "Spezies",
      equipment: "Ausrüstung",
      hp: "Max. Trefferpunkte",
      check: "Prüfe deine Eingaben. Die bisherigen Werte bleiben gespeichert.",
      basis: "Ursprünglich {original} · Gespeichert {current}",
    },
    en: {
      edit: "Correct base scores",
      title: "Edit character",
      preview: "Preview",
      saved: "Change saved.",
      discard: "Discard draft",
      confirm: "Save correction",
      invalid:
        "Correction rejected. Check your base scores and remaining hit points.",
      conflict: "The saved sheet changed. This correction was not applied.",
      saving: "Saving. This preview is unconfirmed.",
      unknown:
        "Save unconfirmed. Mira will check this request after refreshing.",
      retry: "Check sheet",
      storage: "Browser storage is unavailable. Check your draft.",
      blocked: "Refresh successfully before saving.",
      level: "Level {level}",
      background: "Background",
      species: "Species",
      equipment: "Equipment",
      hp: "Maximum hit points",
      check: "Check your input. The saved scores remain unchanged.",
      basis: "Original {original} · Saved {current}",
    },
  },
});
</script>
<template>
  <div data-session-entry class="correction">
    <template v-if="!draft">
      <button
        type="button"
        :disabled="locked || blocked"
        @click="$emit('begin')"
      >
        {{ t("edit") }}
      </button>
      <p v-if="status" role="status">{{ t(status) }}</p>
    </template>
    <CharacterEditor
      v-else
      correction
      :complete="complete"
      :draft="draft.fields"
      :disabled="locked"
      @edit="$emit('edit', $event)"
    >
      <template #heading
        ><h2>{{ t("title") }}</h2></template
      >
      <div v-if="preview && !stale" class="effect">
        <h3>{{ t("preview") }}</h3>
        <div v-for="key in abilityNames" :key="key" class="line">
          <span>{{ t("ability." + key + ".label") }}</span>
          <span
            >{{ preview.baseAbilities[key] ?? "–" }}
            <template v-for="(step, i) in preview.sources[key]" :key="i">
              +{{ step.value }} {{ t(step.kind, { level: step.level }) }}
            </template></span
          >
          <strong>{{ preview.totals[key] ?? "–" }}</strong>
        </div>
        <p>
          {{ t("initiative") }}
          {{
            preview.initiative === undefined
              ? "–"
              : (preview.initiative >= 0 ? "+" : "") + preview.initiative
          }}
          <template v-if="preview.armor !== undefined">
            · {{ t("armorClass") }} {{ preview.armor }}</template
          >
          <template v-if="preview.hp !== undefined">
            · {{ t("hp") }} {{ preview.hp }}</template
          >
        </p>
      </div>
      <template v-if="stale && !locked">
        <p role="alert">{{ t("conflict") }}</p>
        <template v-for="key in abilityNames" :key="key"
          ><p v-if="draft.original[key] !== current[key]">
            {{ t("ability." + key + ".label") }} ·
            {{
              t("basis", {
                original: draft.original[key] || "–",
                current: current[key] || "–",
              })
            }}
          </p></template
        >
      </template>
      <p v-else-if="status" :role="locked ? 'status' : 'alert'">
        {{ t(status) }}
      </p>
      <p v-else-if="blocked" role="status">{{ t("blocked") }}</p>
      <p v-else-if="!preview" role="alert">{{ t("check") }}</p>
      <footer>
        <button type="button" :disabled="locked" @click="$emit('discard')">
          {{ t("discard") }}
        </button>
        <button
          v-if="status === 'unknown'"
          type="button"
          @click="$emit('retry')"
        >
          {{ t("retry") }}
        </button>
        <button
          v-else
          class="primary"
          type="button"
          :disabled="!canSubmit"
          @click="$emit('submit')"
        >
          {{ t("confirm") }}
        </button>
      </footer>
    </CharacterEditor>
  </div>
</template>
<style scoped lang="scss">
.correction {
  margin: var(--space-sm) auto;
  text-align: center;
  font: var(--font-control);
  overflow-wrap: anywhere;
}
.editor {
  text-align: left;
}
h2 {
  font: var(--font-value);
  margin: 0;
}
h3 {
  font: var(--font-message);
  color: var(--color-primary);
}
.effect {
  border-top: var(--panel-border);
  margin-top: var(--space-lg);
  font: var(--font-small);
}
.line {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr) 1.7rem;
  align-items: center;
  gap: var(--space-xs);
  padding-block: var(--space-xs);
  border-bottom: var(--panel-border);
}
strong {
  font: var(--font-message);
  text-align: right;
  color: var(--color-primary);
}
footer {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: var(--space-sm);
  margin-top: var(--space-md);
}
button {
  border: 1px solid currentColor;
  padding: var(--space-sm) var(--space-md);
  max-width: 100%;
}
.primary {
  background: var(--color-primary);
  color: var(--color-background);
}
[role="alert"] {
  color: var(--color-error);
}
</style>
