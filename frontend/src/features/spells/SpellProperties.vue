<script setup lang="ts">
import { useI18n } from "vue-i18n";
import type { SpellRowViewModel } from "./spellRowViewModel";

type Properties = NonNullable<SpellRowViewModel["properties"]>;
const props = defineProps<{
  properties: Properties;
  language: "de" | "en";
  baseFormula?: boolean;
}>();
const { t } = useI18n();
const groups = [
  {
    title: "casting",
    fields: [
      "castingTime",
      "range",
      "area",
      "duration",
      "concentration",
      "ritual",
      "restrictions",
    ],
  },
  {
    title: "effect",
    fields: [
      "description",
      "conditions",
      "attackType",
      "damageTypes",
      "healing",
      "formula",
      "scaling",
    ],
  },
] as const;

function localized(text: { de: string; en?: string }) {
  return text[props.language] ?? text.de;
}
function display(value: Properties[Exclude<keyof Properties, "table">]) {
  if (typeof value === "boolean") return t(value ? "yes" : "no");
  return typeof value === "string" ? t(value) : localized(value);
}
</script>
<template>
  <section
    v-for="group in groups"
    :key="group.title"
    :aria-label="t(group.title)"
  >
    <h3>{{ t(group.title) }}</h3>
    <dl :class="group.title">
      <div v-for="key in group.fields" :key="key" :class="key">
        <dt>{{ t(key === "formula" && baseFormula ? "baseFormula" : key) }}</dt>
        <dd
          :class="{
            gap:
              typeof properties[key] === 'string' && properties[key] !== 'none',
          }"
        >
          {{ display(properties[key]) }}
        </dd>
      </div>
    </dl>
    <table v-if="group.title === 'effect' && properties.table">
      <caption>
        {{
          localized(properties.table.caption)
        }}
      </caption>
      <thead>
        <tr>
          <th scope="col">{{ localized(properties.table.labelHeading) }}</th>
          <th scope="col">{{ localized(properties.table.valueHeading) }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(row, index) in properties.table.rows" :key="index">
          <th scope="row">{{ localized(row.label) }}</th>
          <td>{{ localized(row.value) }}</td>
        </tr>
      </tbody>
    </table>
  </section>
</template>
<style scoped lang="scss">
section {
  border-top: var(--panel-border);
  margin-top: var(--space-md);
  padding-top: var(--space-md);
}
h3 {
  color: var(--color-primary);
  text-transform: uppercase;
  font: var(--font-label);
  letter-spacing: var(--tracking-label);
  margin: 0 0 var(--space-sm);
}
dl,
dd {
  margin: 0;
}
dl {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 9rem), 1fr));
  gap: var(--space-sm) var(--space-md);
}
.casting {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
dt,
caption,
th {
  font: var(--font-control);
}
dd {
  white-space: pre-line;
}
.description,
.restrictions,
.formula,
.scaling {
  grid-column: 1/-1;
}
.formula {
  font-size: 1.1rem;
  padding: var(--space-sm);
  background: var(--color-shade);
  border-radius: var(--radius-control);
}
.gap {
  color: var(--color-warning);
}
table {
  margin-top: var(--space-md);
  width: 100%;
  table-layout: fixed;
  border-collapse: collapse;
}
th,
td,
caption {
  text-align: start;
  padding: var(--space-xs) var(--space-sm);
}
th,
td {
  border-bottom: var(--panel-border);
}
thead {
  background: var(--color-shade);
}
</style>
