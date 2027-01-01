<script setup lang="ts">
import { useI18n } from "vue-i18n";
import type { LevelDraft, LevelView } from "./levelViewModel";
import LevelSummary from "./LevelSummary.vue";
const props = defineProps<{
  rows: LevelDraft[];
  view: LevelView;
  disabled?: boolean;
  hiddenPreview?: boolean;
  first?: boolean;
}>();
const emit = defineEmits<{ edit: [rows: LevelDraft[]] }>();
const { t, locale } = useI18n({
  useScope: "local",
  messages: {
    de: {
      displaced:
        "Diese Änderung würde eine verknüpfte Entscheidung auf eine andere Klassenstufe verschieben. Behalte die bisherige Klassenstufe bei.",
      title: "Bestehende Stufen",
      hint: "In Reihenfolge eintragen. Unbekannte Würfe und Anpassungen bleiben leer.",
      source: "Mit Stufen gilt zusätzlich das Testpaket paths A.",
      add: "{name} eintragen",
      remove: "Letzte Eingabe entfernen",
      level: "Klasse auf Stufe {n}",
      die: "W",
      start: "Würfelmaximum",
      method: "Erwerbsart",
      fixed: "Festwert",
      roll: "Wurf",
      adjustment: "Anpassung",
      open: "Offen",
      invalid:
        "Prüfe Wurf und Anpassung. Nur ganze Zahlen ab null sind als Anpassung möglich.",
      range: "Wurf von 1 bis {die}",
      linked: "Mit einer weiteren Entscheidung verknüpft.",
    },
    en: {
      displaced:
        "This would move a linked choice to a different class level. Keep its original class level.",
      title: "Existing levels",
      hint: "Enter in order. Leave unknown rolls and adjustments blank.",
      source: "Entering levels also selects the paths A test package.",
      add: "Record {name}",
      remove: "Remove last entry",
      level: "Class at level {n}",
      die: "d",
      start: "Die maximum",
      method: "Gain method",
      fixed: "Fixed amount",
      roll: "Roll",
      adjustment: "Adjustment",
      open: "Unknown",
      invalid:
        "Check the roll and adjustment. Adjustments must be whole numbers of zero or more.",
      range: "Roll from 1 to {die}",
      linked: "Linked to another choice.",
    },
  },
});
function add(classId: string) {
  emit("edit", [
    ...props.rows,
    { id: crypto.randomUUID(), classId, roll: "", adjustment: "" },
  ]);
}
function update(
  index: number,
  key: "classId" | "roll" | "adjustment",
  event: Event,
) {
  const field = event.target;
  if (field instanceof HTMLInputElement || field instanceof HTMLSelectElement)
    emit(
      "edit",
      props.rows.map((row, i) =>
        i === index ? { ...row, [key]: field.value } : row,
      ),
    );
}
function die(row: LevelDraft) {
  return props.view.choices.find((c) => c.id === row.classId)?.hitDie;
}
function invalid(row: LevelDraft) {
  return (
    !!row.roll &&
    (!/^\d+$/.test(row.roll) ||
      Number(row.roll) < 1 ||
      Number(row.roll) > (die(row) ?? 0))
  );
}
</script>
<template>
  <fieldset :disabled="disabled">
    <legend>{{ t("title") }}</legend>
    <p>
      {{ t("hint") }} <template v-if="first">{{ t("source") }}</template>
    </p>
    <div v-for="(row, i) in rows" :key="row.id" class="level">
      <label
        >{{ t("level", { n: i + 1 }) }}
        <select
          :value="row.classId"
          :disabled="view.protectedIds.includes(row.id)"
          @change="update(i, 'classId', $event)"
        >
          <option v-for="c in view.choices" :key="c.id" :value="c.id">
            {{ locale.startsWith("de") ? c.de : c.en }} · {{ t("die")
            }}{{ c.hitDie }}
          </option>
        </select></label
      >
      <template v-if="i">
        <label
          >{{ t("method")
          }}<select
            :value="row.fixed ? 'fixed' : 'roll'"
            @change="
              emit(
                'edit',
                rows.map((entry, j) =>
                  j === i ? { ...row, fixed: !row.fixed, roll: '' } : entry,
                ),
              )
            "
          >
            <option value="roll">{{ t("roll") }}</option>
            <option value="fixed">{{ t("fixed") }}</option>
          </select></label
        >
        <label
          >{{ t(row.fixed ? "fixed" : "roll")
          }}<input
            inputmode="numeric"
            :placeholder="t('open')"
            :aria-invalid="invalid(row)"
            :value="row.roll"
            @input="update(i, 'roll', $event)"
        /></label>
        <label
          >{{ t("adjustment")
          }}<input
            inputmode="numeric"
            :placeholder="t('open')"
            :value="row.adjustment"
            @input="update(i, 'adjustment', $event)"
        /></label>
        <small v-if="invalid(row)" role="alert">{{
          t("range", { die: die(row) })
        }}</small>
      </template>
      <small v-else>{{ t("start") }} · {{ die(row) }}</small>
      <small v-if="view.protectedIds.includes(row.id)">{{ t("linked") }}</small>
    </div>
    <div class="actions">
      <button
        v-for="choice in view.choices"
        :key="choice.id"
        type="button"
        @click="add(choice.id)"
      >
        +
        {{
          t("add", { name: locale.startsWith("de") ? choice.de : choice.en })
        }}
      </button>
      <button
        v-if="rows.length > view.saved.length"
        type="button"
        @click="emit('edit', rows.slice(0, -1))"
      >
        {{ t("remove") }}
      </button>
    </div>
    <LevelSummary
      v-if="view.preview && !hiddenPreview"
      :summary="view.preview"
      :choices="view.choices"
      preview
    />
    <p v-else-if="rows.length && !view.preview" role="alert">
      {{ t(view.displaced ? "displaced" : "invalid") }}
    </p>
  </fieldset>
</template>
<style scoped lang="scss">
fieldset {
  margin: var(--space-md) 0;
  padding: 0;
  border: none;
  min-width: 0;
  font: var(--font-control);
  overflow-wrap: anywhere;
}
legend {
  font: var(--font-message);
  color: var(--color-primary);
}
p,
small {
  font: var(--font-small);
}
.level {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 1.4fr) minmax(0, 1fr) minmax(
      0,
      1.3fr
    );
  gap: var(--space-sm);
  align-items: end;
  padding-block: var(--space-sm);
  border-top: var(--panel-border);
}
small {
  grid-column: 1/-1;
}
input,
select,
button {
  box-sizing: border-box;
  min-width: 0;
  max-width: 100%;
  background: var(--color-background);
  border: var(--panel-border);
  border-radius: var(--radius-control);
  color: inherit;
  min-height: var(--control-height);
  padding: var(--space-xs);
  font: inherit;
}
input,
select {
  display: block;
  width: 100%;
  margin-top: var(--space-xs);
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-xs);
}
button {
  color: var(--color-primary);
  padding-inline: var(--space-sm);
}
[aria-invalid="true"],
[role="alert"] {
  color: var(--color-error);
  border-color: currentColor;
}
@media (max-width: 620px) {
  .level {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .level label:first-child,
  .level label:nth-child(2) {
    grid-column: 1/-1;
  }
}
</style>
