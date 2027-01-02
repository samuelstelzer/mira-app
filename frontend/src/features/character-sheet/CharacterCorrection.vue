<script setup lang="ts">
import { useI18n } from "vue-i18n";
import type { LevelDraft, LevelView } from "./levelViewModel";
import RangerChoice from "./RangerChoice.vue";
import LevelGain from "./LevelGain.vue";
import LevelEditor from "./LevelEditor.vue";
import LevelComparison from "./LevelComparison.vue";
import LevelSummary from "./LevelSummary.vue";
import TrainingEditor from "./TrainingEditor.vue";
import OriginEditor from "./OriginEditor.vue";
import ArmorEditor from "./ArmorEditor.vue";
import ArmorCalculation from "./ArmorCalculation.vue";
import CharacterEditor from "./CharacterEditor.vue";
import { abilityNames } from "@/features/character-sheet/overview/characterSheetViewModel";
import type {
  ArmorDraft,
  ScoreDraft,
  TrainingEdit,
  TrainingView,
  OriginDraft,
  OriginGuidance,
  OriginOption,
  CorrectionDraft,
  ScorePreview,
} from "./correctionViewModel";
defineProps<{
  draft?: CorrectionDraft;
  levels?: LevelView;
  training?: TrainingView;
  proposedTraining?: TrainingView;
  options?: readonly OriginOption[];
  savedOrigin?: OriginDraft;
  advice?: OriginGuidance;
  locked: boolean;
  complete: boolean;
  blocked?: boolean;
  status?: string;
  stale: boolean;
  preview?: ScorePreview;
  currentArmor?: ArmorDraft;
  armorIssue?: "value" | "source";
  current: ScoreDraft;
  canSubmit: boolean;
}>();
defineEmits<{
  begin: [kind: CorrectionDraft["kind"]];
  origin: [choice: OriginDraft];
  armor: [draft: ArmorDraft];
  edit: [fields: ScoreDraft];
  training: [change: TrainingEdit];
  discard: [];
  levels: [rows: LevelDraft[]];
  gain: [row: LevelDraft];
  review: [];
  submit: [];
  retry: [];
}>();
const { t } = useI18n({
  useScope: "local",
  messages: {
    de: {
      advance: "Stufe hinzufügen",
      saveLevel: "Aufstieg bestätigen",
      levels: "Stufen korrigieren",
      changed:
        "Der Bogen hat sich geändert. Vergleiche deinen Entwurf mit dem aktuellen Stand.",
      keep: "Entwurf behalten",
      review: "Neue Vorschau prüfen",
      apply: "Erneut anwenden",
      take: "Aktuellen Stand übernehmen",
      languages: "Gespeicherte Sprachen",
      input: "Eingabe",
      training: "Ausbildung und Sprachen",
      gain: "Erwerb speichern",
      levelLimit:
        "Waldläufer 4 · {ability} würde durch die Attributserhöhung 20 übersteigen. Prüfe den früheren Wert oder die Wahl auf dieser Stufe.",
      limit:
        "{ability} würde mit dem Herkunftsbonus 20 vor Ausrüstung überschreiten. Prüfe den Grundwert.",
      origin: "Herkunft bearbeiten",
      edit: "Grundwerte korrigieren",
      title: "Figur bearbeiten",
      preview: "Vorschau",
      saved: "Änderung gespeichert.",
      discard: "Entwurf verwerfen",
      confirm: "Korrektur speichern",
      invalid:
        "Korrektur abgelehnt. Prüfe die Auswahl, Grundwerte und verbleibenden Trefferpunkte.",
      conflict:
        "Der gespeicherte Bogen hat sich geändert. Die Korrektur wurde nicht angewendet.",
      saving: "Speicherung läuft. Die Vorschau ist noch nicht bestätigt.",
      unknown:
        "Speicherung unbestätigt. Mira prüft denselben Auftrag nach dem Abruf erneut.",
      retry: "Stand prüfen",
      independent: "Unabhängige Änderungen im neuen Tab vornehmen",
      storage:
        "Der Browserspeicher ist nicht verfügbar. Prüfe den lokalen Entwurf.",
      blocked: "Speichern ist erst nach erfolgreichem Abruf möglich.",
      level: "Stufe {level}",
      background: "Hintergrund",
      species: "Spezies",
      equipment: "Ausrüstung",
      movement: "Bewegung {feet} Fuß",
      hp: "Max. Trefferpunkte",
      check: "Prüfe deine Eingaben. Die bisherigen Werte bleiben gespeichert.",
      basis: "Ursprünglich {original} · Gespeichert {current}",
    },
    en: {
      advance: "Add level",
      saveLevel: "Confirm level",
      levels: "Correct levels",
      changed:
        "The sheet has changed. Compare your draft with the saved values.",
      keep: "Keep draft",
      review: "Review new preview",
      apply: "Apply again",
      take: "Use saved values",
      languages: "Saved languages",
      input: "Input",
      training: "Training and languages",
      gain: "Save acquisition",
      limit:
        "The origin increase would take {ability} above 20 before equipment. Check the base score.",
      origin: "Edit origin",
      levelLimit:
        "Ranger 4 · The increase would raise {ability} above 20. Check the earlier score or the choice on this level.",
      edit: "Correct base scores",
      title: "Edit character",
      preview: "Preview",
      saved: "Change saved.",
      discard: "Discard draft",
      confirm: "Save correction",
      invalid:
        "Correction rejected. Check your choices, base scores and remaining hit points.",
      conflict: "The saved sheet changed. This correction was not applied.",
      saving: "Saving. This preview is unconfirmed.",
      unknown:
        "Save unconfirmed. Mira will check this request after refreshing.",
      retry: "Check sheet",
      independent: "Make independent changes in a new tab",
      storage: "Browser storage is unavailable. Check your draft.",
      blocked: "Refresh successfully before saving.",
      level: "Level {level}",
      background: "Background",
      species: "Species",
      equipment: "Equipment",
      movement: "Speed {feet} ft",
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
        @click="$emit('begin', 'scores')"
      >
        {{ t("edit") }}
      </button>
      <button
        v-if="options?.length"
        type="button"
        :disabled="locked || blocked"
        @click="$emit('begin', 'origin')"
      >
        {{ t("origin") }}
      </button>
      <button
        v-if="training"
        type="button"
        :disabled="locked || blocked"
        @click="$emit('begin', 'training')"
      >
        {{ t("training") }}
      </button>
      <button
        v-if="
          levels?.choices.length && (!levels.saved.length || levels.summary)
        "
        type="button"
        :disabled="locked || blocked"
        @click="$emit('begin', 'levels')"
      >
        {{ t("levels") }}
      </button>
      <button
        v-if="levels?.summary && levels.canGain"
        type="button"
        :disabled="locked || blocked"
        @click="$emit('begin', 'gain')"
      >
        {{ t("advance") }}
      </button>
      <LevelSummary
        v-if="levels?.summary"
        :summary="levels.summary"
        :choices="levels.choices"
      />
      <RangerChoice
        v-if="
          levels?.path && (levels.path.subclass || levels.path.classTechnique)
        "
        :path="levels.path"
      />
      <OriginEditor
        v-if="savedOrigin"
        :choice="savedOrigin"
        :options="options ?? []"
        :advice="advice"
        summary
      />
      <p v-if="status" role="status">{{ t(status) }}</p>
    </template>
    <CharacterEditor
      v-else
      correction
      :show-scores="draft.kind === 'scores'"
      :complete="complete"
      :draft="draft.fields"
      :disabled="locked"
      @edit="$emit('edit', $event)"
    >
      <template #heading
        ><h2>{{ t("title") }}</h2></template
      >
      <ArmorEditor
        v-if="draft.kind === 'scores' && currentArmor"
        :draft="draft.armor ?? draft.originalArmor ?? currentArmor"
        :original="draft.originalArmor"
        :issue="armorIssue"
        :disabled="locked"
        :current="
          stale || draft.decision === 'reviewed' ? currentArmor : undefined
        "
        @edit="$emit('armor', $event)"
      />
      <OriginEditor
        v-if="draft.origin"
        :choice="draft.origin"
        :options="options ?? []"
        :advice="advice"
        :disabled="locked"
        @edit="$emit('origin', $event)"
      />
      <LevelGain
        v-if="draft.gain && levels"
        :view="levels"
        :gain="draft.gain"
        :disabled="locked"
        :rejected="status === 'invalid'"
        :stale="stale"
        @edit="$emit('gain', $event)"
      />
      <LevelEditor
        v-if="draft.levels && levels"
        :rows="draft.levels"
        :view="levels"
        :hidden-preview="stale || status === 'invalid'"
        :disabled="locked"
        @edit="$emit('levels', $event)"
      />
      <TrainingEditor
        v-if="draft.kind === 'training' && training"
        :book="training"
        :preview="stale ? undefined : proposedTraining"
        :disabled="locked"
        :change="draft.training"
        @edit="$emit('training', $event)"
      />
      <div
        v-if="
          preview &&
          !stale &&
          !draft.gain &&
          !draft.levels &&
          draft.kind !== 'training'
        "
        class="effect"
      >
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
          <template v-if="draft.origin && preview.speed !== undefined">
            · {{ t("movement", { feet: preview.speed }) }}</template
          ><template v-if="preview.recordedMaximum"
            ><br /><template v-if="preview.hp !== undefined"
              >{{ t("calculatedHP") }} · {{ preview.hp }}<br /></template
            >{{ t("personalHP") }} · {{ preview.recordedMaximum }}</template
          ><template v-else-if="preview.hp !== undefined">
            · {{ t("hp") }} {{ preview.hp }}</template
          >
        </p>
        <ArmorCalculation
          v-if="preview.armorDetails"
          :armor="preview.armorDetails"
        />
      </div>
      <template v-if="stale && !locked">
        <p role="alert">
          {{ t(draft.decision === "conflict" ? "conflict" : "changed") }}
        </p>
        <p v-if="status === 'invalid' || status === 'storage'" role="alert">
          {{ t(status) }}
        </p>
        <LevelComparison
          v-if="(draft.levels || draft.gain) && levels"
          :view="levels"
        />
        <template v-for="key in abilityNames" :key="key"
          ><p
            v-if="
              draft.original[key] !== current[key] ||
              draft.fields[key] !== draft.original[key]
            "
          >
            {{ t("ability." + key + ".label") }} ·
            {{
              t("basis", {
                original: draft.original[key] || "–",
                current: current[key] || "–",
              })
            }}
            · {{ t("input") }} {{ draft.fields[key] || "–" }}
          </p></template
        >
      </template>
      <p
        v-else-if="status && !(draft.gain && status === 'invalid')"
        :role="locked ? 'status' : 'alert'"
      >
        {{ t(status) }}
      </p>
      <p v-else-if="blocked" role="status">{{ t("blocked") }}</p>
      <p v-else-if="levels?.levelLimit" role="alert">
        {{
          t("levelLimit", {
            ability: t("ability." + levels.levelLimit + ".label"),
          })
        }}
      </p>
      <p v-else-if="draft.kind === 'scores' && advice?.limitKey" role="alert">
        {{
          t("limit", { ability: t("ability." + advice.limitKey + ".label") })
        }}
      </p>
      <p
        v-else-if="!armorIssue && !preview && !draft.origin && !draft.gain"
        role="alert"
      >
        {{ t("check") }}
      </p>
      <p
        v-if="
          (draft.kind === 'scores' || draft.originalLevels) &&
          training &&
          (stale || draft.decision === 'reviewed')
        "
      >
        {{ t("languages") }} ·
        {{
          [
            ...new Set(
              [...training.entries, ...training.grants]
                .filter((row) => row.category === "language")
                .map((row) => row.target),
            ),
          ].join(", ") || "–"
        }}
      </p>
      <a
        v-if="draft.gain && status === 'unknown' && !blocked"
        href="/sheet"
        target="_blank"
        rel="noopener"
        >{{ t("independent") }}</a
      >
      <footer>
        <button type="button" :disabled="locked" @click="$emit('discard')">
          {{
            t(
              stale &&
                (draft.kind === "scores" || draft.originalLevels) &&
                !draft.decision
                ? "take"
                : "discard",
            )
          }}
        </button>
        <button
          v-if="
            stale &&
            !locked &&
            (draft.kind === 'scores' || levels?.comparison?.rows)
          "
          type="button"
          :disabled="blocked"
          @click="$emit('review')"
        >
          {{ t(draft.decision === "conflict" ? "review" : "keep") }}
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
          {{
            t(
              draft.decision === "reviewed" && !stale
                ? "apply"
                : draft.gain
                  ? "saveLevel"
                  : draft.training?.action === "gain"
                    ? "gain"
                    : "confirm",
            )
          }}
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
a {
  display: inline-flex;
  align-items: center;
  min-height: var(--control-height);
  color: var(--color-primary);
  text-underline-offset: 0.2em;
}
footer {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: var(--space-sm);
  margin-top: var(--space-md);
}
button {
  margin: var(--space-xs);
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
