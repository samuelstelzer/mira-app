<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import LevelSummary from "./LevelSummary.vue";
import type { LevelDraft, LevelView } from "./levelViewModel";
const props = defineProps<{
  gain: LevelDraft;
  view: LevelView;
  disabled: boolean;
  rejected: boolean;
  stale: boolean;
}>();
const emit = defineEmits<{ edit: [gain: LevelDraft] }>();
const { t, locale } = useI18n({
  useScope: "local",
  messages: {
    de: {
      title: "Neue Stufe",
      label: "Klasse",
      choose: "Klasse wählen",
      die: "W",
      method: "Erwerbsart",
      fixed: "Festwert",
      rolled: "Würfeln",
      roll: "Trefferwurf",
      range: "Gib eine ganze Zahl von 1 bis {max} ein.",
      reject: "Aufstieg abgelehnt. Prüfe Klasse und Zuwachs.",
      adjust: "Anpassung",
      known: "Bisher",
      after: "Vorschau",
    },
    en: {
      title: "New level",
      label: "Class",
      choose: "Choose a class",
      die: "d",
      method: "Gain method",
      fixed: "Fixed amount",
      rolled: "Rolled",
      roll: "Hit point roll",
      range: "Enter a whole number from 1 to {max}.",
      reject: "Level rejected. Check the class and gain.",
      adjust: "Adjustment",
      known: "Before",
      after: "Preview",
    },
  },
});
const choice = computed(() =>
  props.view.choices.find((c) => c.id === props.gain.classId),
);
const invalid = computed(
  () =>
    props.rejected ||
    (!props.stale && !!props.gain.roll && !props.view.preview),
);
function update(key: "classId" | "roll", event: Event) {
  const field = event.target;
  if (field instanceof HTMLInputElement || field instanceof HTMLSelectElement)
    emit("edit", { ...props.gain, [key]: field.value });
}
</script>
<template>
  <fieldset :disabled="disabled">
    <legend>{{ t("title") }}</legend>
    <p v-if="view.summary">
      {{ t("known") }} · {{ view.summary.total }}
      <template v-if="!stale">
        · {{ t("adjust") }} {{ view.adjustment ?? "–" }}</template
      >
    </p>
    <label
      >{{ t("label") }}
      <select :value="gain.classId" @change="update('classId', $event)">
        <option value="">{{ t("choose") }}</option>
        <option v-for="c in view.choices" :key="c.id" :value="c.id">
          {{ locale.startsWith("de") ? c.de : c.en }} · {{ t("die")
          }}{{ c.hitDie }}
        </option>
      </select></label
    >
    <label
      >{{ t("method")
      }}<select
        :value="gain.fixed ? 'fixed' : 'roll'"
        @change="emit('edit', { ...gain, fixed: !gain.fixed, roll: '' })"
      >
        <option value="roll">{{ t("rolled") }}</option>
        <option value="fixed">{{ t("fixed") }}</option>
      </select></label
    >
    <label
      >{{ t(gain.fixed ? "fixed" : "roll") }}
      <input
        inputmode="numeric"
        :value="gain.roll"
        :disabled="!choice"
        :aria-invalid="invalid"
        aria-describedby="gain-rule"
        @input="update('roll', $event)"
    /></label>
    <p id="gain-rule" v-if="choice" :role="invalid ? 'alert' : undefined">
      {{ rejected ? t("reject") : "" }} {{ t("range", { max: choice.hitDie }) }}
    </p>
    <LevelSummary
      v-if="view.preview && !rejected && !stale"
      :summary="view.preview"
      :choices="view.choices"
      preview
    />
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
p {
  font: var(--font-small);
}
label {
  display: block;
  margin-block: var(--space-sm);
}
input,
select {
  box-sizing: border-box;
  display: block;
  width: 100%;
  margin-top: var(--space-xs);
  background: var(--color-background);
  border: var(--panel-border);
  border-radius: var(--radius-control);
  color: inherit;
  min-height: var(--control-height);
  padding: var(--space-xs);
  font: inherit;
}
[aria-invalid="true"],
[role="alert"] {
  color: var(--color-error);
  border-color: currentColor;
}
</style>
