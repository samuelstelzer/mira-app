<script setup lang="ts">
import { useI18n } from "vue-i18n";
import type { ArmorDraft } from "./correctionViewModel";
const props = defineProps<{
  draft: ArmorDraft;
  disabled: boolean;
  original?: ArmorDraft;
  current?: ArmorDraft;
}>();
const emit = defineEmits<{ edit: [draft: ArmorDraft] }>();
function choose(event: Event) {
  const kind = (event.target as HTMLSelectElement).value;
  if (kind === "total" || kind === "modifier" || kind === "calculated")
    emit("edit", { kind, value: "", source: "" });
}
function edit(key: "value" | "source", event: Event) {
  emit("edit", {
    ...props.draft,
    [key]: (event.target as HTMLInputElement).value,
  });
}
const { t } = useI18n({
  useScope: "local",
  messages: {
    de: {
      title: "Rüstungsklasse",
      method: "Wert für den Bogen",
      calculated: "Berechnung",
      total: "Persönlicher Gesamtwert",
      modifier: "Bonus oder Abzug",
      source: "Quelle (optional)",
      fixed: "Der Gesamtwert bleibt bei Änderungen der Berechnung gleich.",
      signed:
        "Der Bonus oder Abzug wird zur Berechnung addiert. Nutze ein Minus für einen Abzug.",
      original: "Ausgangswert",
      saved: "Gespeichert",
      unknown: "Quelle unbekannt",
    },
    en: {
      title: "Armor Class",
      method: "Value on the sheet",
      calculated: "Calculation",
      total: "Personal total",
      modifier: "Bonus or penalty",
      source: "Source (optional)",
      fixed: "The total stays the same when the calculation changes.",
      signed:
        "The bonus or penalty is added to the calculation. Use a minus sign for a penalty.",
      original: "Original",
      saved: "Saved",
      unknown: "Unknown source",
    },
  },
});
</script>
<template>
  <fieldset :disabled="disabled">
    <legend>{{ t("title") }}</legend>
    <p v-if="current && original">
      {{ t("original") }} · {{ t(original.kind) }} {{ original.value
      }}<template v-if="original.kind !== 'calculated'">
        · {{ original.source || t("unknown") }}</template
      >
    </p>
    <p v-if="current">
      {{ t("saved") }} · {{ t(current.kind) }} {{ current.value
      }}<template v-if="current.kind !== 'calculated'">
        · {{ current.source || t("unknown") }}</template
      >
    </p>
    <label
      >{{ t("method")
      }}<select :value="draft.kind" @change="choose">
        <option
          v-for="kind in ['calculated', 'total', 'modifier']"
          :key="kind"
          :value="kind"
        >
          {{ t(kind) }}
        </option>
      </select></label
    >
    <template v-if="draft.kind !== 'calculated'">
      <small id="armor-guide">{{
        t(draft.kind === "total" ? "fixed" : "signed")
      }}</small>
      <label
        >{{ t(draft.kind)
        }}<input
          autocomplete="off"
          :value="draft.value"
          aria-describedby="armor-guide"
          @input="edit('value', $event)"
      /></label>
      <label
        >{{ t("source")
        }}<input
          autocomplete="off"
          :value="draft.source"
          @input="edit('source', $event)"
      /></label>
    </template>
  </fieldset>
</template>
<style scoped>
fieldset {
  min-width: 0;
  margin: var(--space-md) 0;
  padding: 0;
  border: 0;
}
legend {
  font: var(--font-message);
  color: var(--color-primary);
}
label,
input,
select {
  display: block;
  width: 100%;
  margin-block: var(--space-xs);
}
input,
select {
  box-sizing: border-box;
  min-height: var(--control-height);
  border: var(--panel-border);
  border-radius: var(--space-xs);
  padding: var(--space-xs);
  font: 1rem/1.4 var(--font-ui);
  background: var(--panel-background);
  color: inherit;
}
small,
p {
  font: var(--font-small);
}
</style>
