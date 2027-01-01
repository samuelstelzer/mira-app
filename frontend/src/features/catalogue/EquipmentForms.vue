<script setup lang="ts">
import { computed, ref } from "vue";
import type { EquipmentForm } from "./propertyViewModel";
import PropertyValue from "./PropertyValue.vue";
import PropertyIcon from "./PropertyIcon.vue";
const props = defineProps<{ forms: EquipmentForm[]; language: "de" | "en" }>();
const fields = ["weightKg", "costGoldPieces"] as const;
const selected = ref("");
const current = computed(() =>
  props.forms.find((form) => form.name.de === selected.value),
);
const labels = computed(() =>
  props.language === "de"
    ? {
        form: "Form",
        all: "Alle Formen",
        weightKg: "Gewicht",
        costGoldPieces: "Kosten",
        gold: "GM",
      }
    : {
        form: "Form",
        all: "All forms",
        weightKg: "Weight",
        costGoldPieces: "Cost",
        gold: "GP",
      },
);
</script>
<template>
  <div class="comparison">
    <label
      >{{ labels.form }}
      <span class="picker">
        <select v-model="selected">
          <option value="">{{ labels.all }}</option>
          <option
            v-for="form in forms"
            :key="form.name.de"
            :value="form.name.de"
          >
            {{ form.name[language] }}
          </option>
        </select>
        <svg aria-hidden="true" viewBox="0 0 20 20">
          <path
            d="m5 8 5 5 5-5"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg> </span
    ></label>
    <div aria-live="polite">
      <dl v-if="current">
        <div v-for="field in fields" :key="field">
          <dt><PropertyIcon :kind="field" />{{ labels[field] }}</dt>
          <dd>
            <PropertyValue
              :field="current[field]"
              :language="language"
              :unit="field === 'weightKg' ? 'kg' : labels.gold"
            />
          </dd>
        </div>
      </dl>
      <table v-else :aria-label="labels.all">
        <thead>
          <tr>
            <th scope="col">{{ labels.form }}</th>
            <th v-for="field in fields" :key="field" scope="col">
              <span><PropertyIcon :kind="field" />{{ labels[field] }}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="form in forms" :key="form.name.de">
            <th scope="row">{{ form.name[language] }}</th>
            <td v-for="field in fields" :key="field">
              <PropertyValue
                :field="form[field]"
                :language="language"
                :unit="field === 'weightKg' ? 'kg' : labels.gold"
              />
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
<style scoped lang="scss">
.comparison {
  container-type: inline-size;
  overflow-wrap: anywhere;
  hyphens: auto;
}
label,
dt,
thead {
  font: var(--font-control);
}
label,
dt,
thead span {
  display: flex;
  align-items: center;
  gap: var(--space-xs);
  flex-wrap: wrap;
}
label {
  gap: var(--space-sm);
}
.picker {
  position: relative;
  flex: 1 1 9rem;
  min-width: 0;
  max-width: 18rem;
}
select {
  appearance: none;
  width: 100%;
  min-height: var(--control-height);
  border: var(--panel-border);
  border-radius: var(--radius-control);
  padding: 0.4rem 2.4rem 0.4rem 0.75rem;
  background: var(--color-surface);
  color: var(--color-text);
  font: var(--font-control);
  text-overflow: ellipsis;
}
.picker svg {
  position: absolute;
  right: 0.75rem;
  top: 50%;
  transform: translateY(-50%);
  width: 1.1rem;
  pointer-events: none;
  color: var(--color-primary);
}
dl,
table {
  margin: var(--space-sm) 0 0;
  width: 100%;
}
dl > div {
  display: grid;
  grid-template-columns: minmax(0, 40%) minmax(0, 1fr);
  align-items: center;
  gap: 0.5rem;
  padding-block: 0.4rem;
}
dd {
  margin: 0;
}
table {
  border-collapse: collapse;
  table-layout: fixed;
  text-align: left;
}
th,
td {
  text-align: start;
  padding: 0.55rem 0.25rem;
}
tbody tr {
  border-top: var(--panel-border);
}
tbody th {
  font-weight: var(--reading-weight);
}
@container (max-width:21rem) {
  thead span {
    width: fit-content;
    flex-direction: column;
    align-items: center;
    text-align: center;
    gap: 0.2rem;
  }
  thead th {
    vertical-align: bottom;
  }
  th,
  td {
    padding-inline: 0.12rem;
  }
}
@container (max-width:13rem) {
  dl > div {
    grid-template-columns: 1fr;
  }
  tr {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  th:first-child {
    grid-column: 1/-1;
  }
  tbody th {
    font-weight: var(--reading-emphasis);
    padding-bottom: 0;
  }
  thead th:first-child {
    position: absolute;
    clip-path: inset(50%);
  }
  thead,
  tbody,
  table {
    display: block;
  }
  table {
    font-size: 0.875em;
  }
}
</style>
