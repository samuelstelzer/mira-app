<script setup lang="ts">
import { useI18n } from "vue-i18n";
import type {
  TrainingView,
  TrainingValue,
  TrainingEdit,
} from "./correctionViewModel";
import { abilityNames } from "@/features/character-sheet/overview/characterSheetViewModel";
const props = defineProps<{
  book: TrainingView;
  preview?: TrainingView;
  change?: TrainingEdit;
  disabled: boolean;
}>();
const emit = defineEmits<{ edit: [value: TrainingEdit] }>();
const { t, locale } = useI18n({
  useScope: "local",
  messages: {
    de: {
      title: "Ausbildung und Sprachen",
      individual: "Eigene Einträge",
      grant: "Unabhängige Gewährungen",
      record: "Bestehendes nachtragen",
      gain: "Neu erworben",
      correct: "Eintrag korrigieren",
      remove: "Eintrag entfernen",
      pending: "Quelle unbekannt",
      category: "Art",
      target: "Bezeichnung",
      rank: "Ausbildungsgrad",
      source: "Quelle (optional)",
      skill: "Fertigkeit",
      save: "Rettungswurf",
      tool: "Werkzeug",
      language: "Sprache",
      other: "Sonstige Übung",
      trained: "Geübt",
      none: "Ungeübt",
      half: "Halbe Übung",
      expertise: "Expertise",
      effect: "Vorschau",
      problem:
        "Prüfe Bezeichnung und Quelle. Jeder eigene Eintrag ist nur einmal möglich.",
      empty: "Keine Einträge",
      removed: "Entfernen",
      unknown: "Bonus offen",
    },
    en: {
      title: "Training and languages",
      individual: "Individual entries",
      grant: "Independent grants",
      record: "Record existing entry",
      gain: "New acquisition",
      correct: "Correct entry",
      remove: "Remove entry",
      pending: "Source unknown",
      category: "Category",
      target: "Name",
      rank: "Training rank",
      source: "Source (optional)",
      skill: "Skill",
      save: "Saving throw",
      tool: "Tool",
      language: "Language",
      other: "Other training",
      trained: "Trained",
      none: "Untrained",
      half: "Half proficiency",
      expertise: "Expertise",
      effect: "Preview",
      problem:
        "Check the name and source. Each individual entry must be unique.",
      empty: "No entries",
      removed: "Remove",
      unknown: "Bonus unknown",
    },
  },
});
const skills: Record<string, [string, string]> = {
  acrobatics: ["Akrobatik", "Acrobatics"],
  animalHandling: ["Mit Tieren umgehen", "Animal Handling"],
  arcana: ["Arkane Kunde", "Arcana"],
  athletics: ["Athletik", "Athletics"],
  deception: ["Täuschen", "Deception"],
  history: ["Geschichte", "History"],
  insight: ["Motiv erkennen", "Insight"],
  intimidation: ["Einschüchtern", "Intimidation"],
  investigation: ["Nachforschungen", "Investigation"],
  medicine: ["Heilkunde", "Medicine"],
  nature: ["Naturkunde", "Nature"],
  perception: ["Wahrnehmung", "Perception"],
  performance: ["Auftreten", "Performance"],
  persuasion: ["Überzeugen", "Persuasion"],
  religion: ["Religion", "Religion"],
  sleightOfHand: ["Fingerfertigkeit", "Sleight of Hand"],
  stealth: ["Heimlichkeit", "Stealth"],
  survival: ["Überlebenskunst", "Survival"],
};
const categories = ["skill", "save", "tool", "language", "other"] as const;
const ranks = ["none", "half", "trained", "expertise"] as const;
function label(category: string, target: string) {
  if (category === "save") return t("ability." + target + ".label");
  if (category === "skill")
    return skills[target]?.[locale.value.startsWith("de") ? 0 : 1] ?? target;
  return target;
}
function description(row: TrainingValue, view: TrainingView) {
  const { category, target, rank } = row;
  const bonus = view.bonuses[category + ":" + target];
  const result = [t(category), label(category, target)];
  if (category !== "language") result.push(t(rank));
  if (category === "skill" || category === "save")
    result.push(
      bonus === undefined ? t("unknown") : (bonus >= 0 ? "+" : "") + bonus,
    );
  return result.join(" · ");
}
function start(action: "record" | "gain") {
  emit("edit", {
    action,
    value: { category: "tool", rank: "trained", target: "" },
  });
}
function correct(row: TrainingView["entries"][number]) {
  const { id, category, rank, target, source } = row;
  emit("edit", {
    action: "correct",
    id,
    value: { category, target, rank, source },
  });
}
function update(field: keyof TrainingValue, event: Event) {
  const edit = props.change;
  if (
    !edit ||
    edit.action === "remove" ||
    !(
      event.target instanceof HTMLSelectElement ||
      event.target instanceof HTMLInputElement
    )
  )
    return;
  const value = { ...edit.value };
  const text = event.target.value;
  if (field === "category") {
    const category = categories.find((key) => key === text);
    if (!category) return;
    value.category = category;
    value.rank = "trained";
    value.target = "";
  } else if (field === "rank") {
    const rank = ranks.find((key) => key === text);
    if (!rank) return;
    value.rank = rank;
  } else if (field === "source") value.source = text || undefined;
  else value.target = text;
  emit("edit", { ...edit, value });
}
</script>
<template>
  <fieldset :disabled="disabled">
    <legend>{{ t("title") }}</legend>
    <h3>{{ t("individual") }}</h3>
    <p v-if="!book.entries.length">{{ t("empty") }}</p>
    <div v-for="row in book.entries" :key="row.id" class="entry">
      <button type="button" @click="correct(row)">
        {{ description(row, book) }}
      </button>
      <small
        >{{ row.source || t("pending")
        }}<template v-if="row.acquired"> · {{ t("gain") }}</template></small
      >
    </div>
    <h3 v-if="book.grants.length">{{ t("grant") }}</h3>
    <p v-for="(row, i) in book.grants" :key="i" class="grant">
      {{ description(row, book) }} · {{ row.source }}
    </p>
    <div class="actions">
      <button type="button" @click="start('record')">
        {{ t("record") }}</button><button type="button" @click="start('gain')">
        {{ t("gain") }}
      </button>
    </div>
    <template v-if="change">
      <h3>{{ t(change.action) }}</h3>
      <template v-if="change.action === 'remove'">
        <template v-for="row in book.entries" :key="row.id"
          ><p v-if="row.id === change.id">
            {{ description(row, book) }}
          </p></template
        >
      </template>
      <template v-if="change.action !== 'remove'">
        <label
          >{{ t("category")
          }}<select
            :value="change.value.category"
            @change="update('category', $event)"
          >
            <option v-for="key in categories" :key="key" :value="key">
              {{ t(key) }}
            </option>
          </select></label
        >
        <label
          >{{ t("target") }}
          <select
            v-if="
              change.value.category === 'save' ||
              change.value.category === 'skill'
            "
            :value="change.value.target"
            @change="update('target', $event)"
          >
            <option value="">–</option>
            <option
              v-for="key in change.value.category === 'save'
                ? abilityNames
                : Object.keys(skills)"
              :key="key"
              :value="key"
            >
              {{ label(change.value.category, key) }}
            </option>
          </select>
          <input
            v-else
            maxlength="120"
            autocomplete="off"
            :value="change.value.target"
            @input="update('target', $event)"
          />
        </label>
        <label v-if="['tool', 'skill'].includes(change.value.category)"
          >{{ t("rank")
          }}<select :value="change.value.rank" @change="update('rank', $event)">
            <option v-for="key in ranks" :key="key" :value="key">
              {{ t(key) }}
            </option>
          </select></label
        >
        <label
          >{{ t("source")
          }}<input
            maxlength="120"
            autocomplete="off"
            :value="change.value.source ?? ''"
            @input="update('source', $event)"
        /></label>
        <button
          v-if="change.action === 'correct'"
          type="button"
          @click="$emit('edit', { action: 'remove', id: change.id })"
        >
          {{ t("remove") }}
        </button>
      </template>
      <section v-if="preview" class="training-preview" aria-live="polite">
        <h3>{{ t("effect") }}</h3>
        <p v-for="row in preview.entries" :key="row.id">
          {{ description(row, preview) }} · {{ row.source || t("pending") }}
        </p>
        <p v-if="!preview.entries.length">{{ t("empty") }}</p>
        <p v-for="(row, i) in preview.grants" :key="i">
          {{ t("grant") }} · {{ description(row, preview) }} · {{ row.source }}
        </p>
      </section>
      <p
        v-else-if="change.action !== 'remove' && change.value.target"
        role="status"
      >
        {{ t("problem") }}
      </p>
    </template>
  </fieldset>
</template>
<style scoped lang="scss">
fieldset {
  margin: var(--space-md) 0;
  padding: 0;
  min-width: 0;
  border: 0;
}
legend,
h3 {
  font: var(--font-message);
  color: var(--color-primary);
}
.entry {
  display: grid;
  gap: var(--space-xs);
  margin-block: var(--space-sm);
}
button,
select,
input {
  box-sizing: border-box;
  min-width: 0;
  font: var(--font-control);
  color: inherit;
  background: var(--panel-background);
  border: var(--panel-border);
  border-radius: var(--space-xs);
  padding: var(--space-sm);
  min-height: 44px;
  max-width: 100%;
  text-align: left;
}
button {
  color: var(--color-primary);
  white-space: normal;
  overflow-wrap: anywhere;
}
label,
select,
input {
  display: block;
  width: 100%;
  margin-block: var(--space-xs);
}
p,
small {
  font: var(--font-small);
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-sm);
}
.training-preview {
  border-top: var(--panel-border);
  margin-top: var(--space-md);
}
</style>
