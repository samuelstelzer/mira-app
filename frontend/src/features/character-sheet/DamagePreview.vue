<script setup lang="ts">
import { computed, nextTick, ref } from "vue";
import { useI18n } from "vue-i18n";
import { previewDamage } from "./previewDamage";
import type { DamageDraft, DamageBasis } from "./damageViewModel";

const props = defineProps<{
  basis: DamageBasis;
  draft?: DamageDraft;
  locked?: boolean;
  failed?: boolean;
}>();
const emit = defineEmits<{ update: [draft?: DamageDraft]; reserve: [] }>();
const { t } = useI18n({
  useScope: "local",
  messages: {
    de: {
      open: "Schaden prüfen",
      amount: "Erlittener Schaden",
      note: "Nach allen Modifikatoren, vor Abzug temporärer TP.",
      title: "Schadensvorschau",
      pending: "Nicht gesendet",
      cancel: "Abbrechen",
      discard: "Verwerfen",
      keep: "Behalten und prüfen",
      invalid: "Gib eine positive ganze Zahl ein.",
      missingCurrent: "Ergänze die aktuellen TP.",
      missingTemporary: "Ergänze die temporären TP.",
      missingBoth: "Ergänze die aktuellen und temporären TP.",
      inconsistent: "Prüfe die gespeicherten Trefferpunkte.",
      absorbed: "Aufgefangen",
      lost: "TP verloren",
      excess: "Überschuss",
      reached: "Die TP würden auf null fallen.",
      zero: "Weiterer Schaden bei null TP.",
      changed: "Die Trefferpunkte haben sich geändert.",
      original: "Bei Eingabe",
      now: "Jetzt",
      failure:
        "Der Entwurf konnte nicht sicher geladen oder aufbewahrt werden.",
      current: "Trefferpunkte",
      temp: "Temporäre TP",
      unknown: "Unbekannt",
    },
    en: {
      open: "Preview damage",
      amount: "Damage taken",
      note: "After all modifiers, before temporary HP absorb damage.",
      title: "Damage preview",
      pending: "Unsent",
      cancel: "Cancel",
      discard: "Discard",
      keep: "Keep and review",
      invalid: "Enter a positive whole number.",
      missingCurrent: "Fill in current HP.",
      missingTemporary: "Fill in temporary HP.",
      missingBoth: "Fill in current and temporary HP.",
      inconsistent: "Check your saved hit points.",
      absorbed: "Absorbed",
      lost: "HP lost",
      excess: "Excess",
      reached: "HP would drop to zero.",
      zero: "Further damage at zero HP.",
      changed: "Hit points have changed.",
      original: "When entered",
      now: "Now",
      failure: "The draft could not be loaded or stored safely.",
      current: "Hit points",
      temp: "Temporary HP",
      unknown: "Unknown",
    },
  },
});
const entry = ref<HTMLButtonElement>();
const field = ref<HTMLInputElement>();
const editing = ref(false);
const changed = computed(() => {
  const before = props.draft?.basis;
  return (
    !!before &&
    (before.current !== props.basis.current ||
      before.maximum !== props.basis.maximum ||
      before.temporary !== props.basis.temporary)
  );
});
const preview = computed(
  () => props.draft && previewDamage(props.draft.amount, props.basis),
);
function balances(value: DamageBasis) {
  return (
    (value.current ?? t("unknown")) + " / " + (value.maximum ?? t("unknown"))
  );
}
function edit(amount: string) {
  if (!props.locked) emit("update", { amount, basis: props.basis });
}
async function open() {
  if (!props.draft) emit("reserve");
  editing.value = true;
  await nextTick();
  field.value?.focus();
}
async function discard() {
  editing.value = false;
  emit("update");
  await nextTick();
  entry.value?.focus();
}
</script>
<template>
  <section data-damage :aria-label="t('title')">
    <button
      v-if="!editing && !draft && !failed"
      ref="entry"
      type="button"
      class="entry"
      :disabled="locked"
      @click="open"
    >
      <svg
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.6"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M12 2 3 6v5q1 7 9 11 8-4 9-11V6Z M14 5l-5 7h6l-5 7" />
      </svg>
      {{ t("open") }}
    </button>
    <div v-else class="panel">
      <div class="row">
        <h2>{{ t("title") }}</h2>
        <span v-if="draft">{{ t("pending") }}</span>
      </div>
      <p v-if="failed" role="alert">{{ t("failure") }}</p>
      <template v-if="!failed || draft">
        <div>
          <label for="damage">{{ t("amount") }}</label>
          <input
            ref="field"
            id="damage"
            type="text"
            inputmode="numeric"
            autocomplete="off"
            spellcheck="false"
            :value="draft?.amount ?? ''"
            :disabled="locked"
            :readonly="changed"
            :aria-invalid="preview === 'invalid'"
            aria-describedby="hint effect"
            @input="edit(($event.target as HTMLInputElement).value)"
          />
          <p id="hint">{{ t("note") }}</p>
        </div>
        <div id="effect" aria-live="polite" aria-atomic="true">
          <template v-if="changed && draft">
            <p class="attention">{{ t("changed") }}</p>
            <dl
              v-for="(value, key) in { original: draft.basis, now: basis }"
              :key="key"
            >
              <dt>{{ t(key) }}</dt>
              <dd>{{ balances(value) }}</dd>
              <dt>{{ t("temp") }}</dt>
              <dd>{{ value.temporary ?? t("unknown") }}</dd>
            </dl>
          </template>
          <p v-else-if="typeof preview === 'string'" class="attention">
            {{ t(preview) }}
          </p>
          <template v-else-if="preview">
            <dl>
              <dt>{{ t("current") }}</dt>
              <dd>
                {{ balances(basis) }} →
                <b>{{ balances({ ...basis, current: preview.current }) }}</b>
              </dd>
              <dt>{{ t("temp") }}</dt>
              <dd>
                {{ basis.temporary }} → <b>{{ preview.temporary }}</b>
              </dd>
            </dl>
            <dl class="breakdown">
              <dt>{{ t("absorbed") }}</dt>
              <dd>{{ preview.absorbed }}</dd>
              <dt>{{ t("lost") }}</dt>
              <dd>{{ preview.lost }}</dd>
              <dt>{{ t("excess") }}</dt>
              <dd>{{ preview.excess }}</dd>
            </dl>
            <p v-if="preview.current === 0" class="attention">
              {{ t(basis.current === 0 ? "zero" : "reached") }}
            </p>
          </template>
        </div>
      </template>
      <div class="row actions">
        <button type="button" :disabled="locked" @click="discard">
          {{ t(changed || failed ? "discard" : "cancel") }}
        </button>
        <button
          v-if="changed && draft"
          type="button"
          :disabled="locked"
          @click="
            edit(draft.amount);
            open();
          "
        >
          {{ t("keep") }}
        </button>
      </div>
    </div>
  </section>
</template>
<style scoped lang="scss">
section {
  margin-top: var(--space-md);
  font: var(--font-control);
  overflow-wrap: anywhere;
  font-variant-numeric: tabular-nums;
}
.entry,
.row {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  flex-wrap: wrap;
}
.entry {
  justify-content: center;
  width: 100%;
  border: 1px solid var(--color-border);
  background: var(--panel-background);
  color: var(--color-primary);
}
button {
  padding: var(--space-sm) var(--space-md);
}
button:enabled:hover {
  border-color: currentColor;
  text-decoration: underline;
}
button:disabled {
  opacity: 0.65;
}
.panel {
  background: var(--panel-background);
  border: var(--panel-border);
  border-radius: var(--radius-panel);
  padding: var(--space-md);
}
.row {
  justify-content: space-between;
}
h2 {
  font: var(--font-message);
  color: var(--color-primary);
  margin: 0;
}
span,
#hint {
  font: var(--font-small);
}
label {
  display: block;
  margin: var(--space-md) 0 var(--space-xs);
}
input {
  width: 100%;
  box-sizing: border-box;
  background: var(--color-background);
  color: var(--color-text);
  border: var(--panel-border);
  border-radius: var(--radius-control);
  padding: var(--space-sm);
  font: var(--font-message);
}
p {
  margin: var(--space-xs) 0 0;
}
.attention,
[role="alert"] {
  margin-top: var(--space-md);
  color: var(--color-error);
}
dl {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.35fr);
  gap: var(--space-xs);
  margin: var(--space-md) 0 0;
  padding-top: var(--space-sm);
  border-top: 1px solid var(--color-border);
}
dd {
  text-align: right;
  margin: 0;
}
b {
  color: var(--color-accent);
}
@container (min-width: 41rem) {
  .panel {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr);
    column-gap: var(--space-xl);
    align-items: start;
  }
  .row,
  [role="alert"] {
    grid-column: 1/-1;
  }
  #effect {
    min-width: 0;
  }
}
.actions {
  margin-top: var(--space-md);
  justify-content: flex-end;
  button {
    border: 1px solid var(--color-border);
  }
  button + button {
    background: var(--color-primary);
    color: var(--color-background);
  }
}
</style>
