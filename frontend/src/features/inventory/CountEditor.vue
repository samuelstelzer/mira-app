<script setup lang="ts">
import { computed, ref, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import type {
  CorrectionViewModel,
  CountActionViewModel,
} from "./inventoryRowViewModel";
const props = defineProps<{
  edit: CorrectionViewModel;
  title: string;
  current?: number;
  currentTitle?: string;
  editable?: boolean;
  writable?: boolean;
}>();
const emit = defineEmits<{ count: [action: CountActionViewModel] }>();
const input = ref<HTMLInputElement>();
const confirm = ref<HTMLButtonElement>();
onMounted(() => {
  if (props.edit.individual) confirm.value?.focus();
  if (props.edit.state === "draft") input.value?.select();
});
const pending = computed(() =>
  ["saving", "unknown"].includes(props.edit.state),
);
const conflict = computed(() => props.edit.state === "conflict");
const { t } = useI18n({
  useScope: "local",
  messages: {
    de: {
      label: "Neue Gesamtzahl",
      amount: "Zugang",
      single: "Ein neues Exemplar · Menge 1",
      add: "Zugang bestätigen",
      invalidAmount:
        "Gib eine positive ganze Zahl ein. Insgesamt sind höchstens 2.147.483.647 möglich.",
      refused: "Zugang abgelehnt. Bitte prüfe die Eingabe.",
      unavailable: "Dieser Zugang ist nicht mehr möglich.",
      now: "Aktuell · {name}",
      changed: "Die Definition hat sich geändert. Prüfe den Typ erneut.",
      apply: "Korrektur bestätigen",
      cancel: "Abbrechen",
      review: "Eingabe erneut prüfen",
      discard: "Aktuellen Stand übernehmen",
      before: "Bisher {n}",
      after: "Danach {n}",
      remove: "Der Stapel wird entfernt.",
      invalid: "Gib eine ganze Zahl zwischen 0 und 2147483647 ein.",
      rejected: "Korrektur abgelehnt. Bitte prüfe die Eingabe.",
      saving: "Wird gespeichert · noch unbestätigt",
      unknown:
        "Antwort fehlt · noch unbestätigt. Mira prüft den Vorgang erneut.",
      conflict: "Stapel oder Definition geändert. Aktuell {n}.",
      gone: "Dieser Stapel lässt sich nicht mehr berichtigen.",
      drop: "Eingabe verwerfen",
      intent: "Deine Eingabe {n}",
    },
    en: {
      label: "New total",
      amount: "Amount to add",
      single: "One new copy · Quantity 1",
      add: "Confirm addition",
      invalidAmount:
        "Enter a positive whole number. The total cannot exceed 2,147,483,647.",
      refused: "Addition rejected. Check your entry.",
      unavailable: "This addition is no longer available.",
      now: "Now · {name}",
      changed: "The definition changed. Check the type again.",
      apply: "Confirm correction",
      cancel: "Cancel",
      review: "Review my entry",
      discard: "Use current count",
      before: "Before {n}",
      after: "After {n}",
      remove: "The stack will be removed.",
      invalid: "Enter a whole number between 0 and 2147483647.",
      rejected: "Correction rejected. Check your entry.",
      saving: "Saving · unconfirmed",
      unknown: "No reply · unconfirmed. Mira will check again.",
      conflict: "Stack or definition changed. Current count {n}.",
      gone: "This stack can no longer be corrected.",
      drop: "Discard entry",
      intent: "Your entry {n}",
    },
  },
});
function update(event: Event) {
  if (event.target instanceof HTMLInputElement)
    emit("count", {
      kind: "edit",
      item: props.edit.item,
      input: event.target.value,
    });
}
</script>
<template>
  <form @submit.prevent="emit('count', { kind: 'confirm', item: edit.item })">
    <strong>{{ title }}</strong>
    <template v-if="edit.state === 'unavailable'">
      <p role="alert">
        {{ t(edit.definitionId ? "unavailable" : "gone") }}
        {{ t("intent", { n: edit.input }) }}
      </p>
    </template>
    <template v-else>
      <label v-if="!pending && !edit.individual"
        >{{ t(edit.definitionId ? "amount" : "label") }}
        <input
          ref="input"
          type="text"
          inputmode="numeric"
          autocomplete="off"
          :disabled="!editable || conflict"
          :value="edit.input"
          @input="update"
        />
      </label>
      <div aria-live="polite">
        <p v-if="edit.individual">{{ t("single") }}</p>
        <p v-if="edit.state === 'invalid'" role="alert">
          {{ t(edit.definitionId ? "refused" : "rejected") }}
        </p>
        <p v-else-if="edit.total === undefined && !conflict">
          {{ t(edit.definitionId ? "invalidAmount" : "invalid") }}
        </p>
        <p v-else-if="!edit.individual">
          {{ t("before", { n: edit.before }) }}
          <template v-if="edit.definitionId"> + {{ edit.input }}</template>
          <template v-if="!conflict">
            → {{ t("after", { n: edit.total }) }}</template
          >
        </p>
        <p v-if="conflict" role="alert">
          {{ edit.creating ? t("changed") : t("conflict", { n: current }) }}
          <span v-if="currentTitle">{{
            t("now", { name: currentTitle })
          }}</span>
        </p>
        <p v-if="edit.total === 0 && !conflict && edit.state !== 'invalid'">
          {{ t("remove") }}
        </p>
        <p v-if="pending" role="status">{{ t(edit.state) }}</p>
      </div>
    </template>
    <div v-if="!pending" class="actions">
      <button
        v-if="conflict"
        type="button"
        class="primary"
        :disabled="!writable"
        @click="emit('count', { kind: 'review', item: edit.item })"
      >
        {{ t("review") }}
      </button>
      <button
        v-else-if="edit.state !== 'unavailable'"
        ref="confirm"
        type="submit"
        class="primary"
        :disabled="
          !writable ||
          edit.state !== 'draft' ||
          edit.total === undefined ||
          edit.total === current
        "
      >
        {{ t(edit.definitionId ? "add" : "apply") }}
      </button>
      <button
        type="button"
        @click="emit('count', { kind: 'discard', item: edit.item })"
      >
        {{
          t(
            conflict && !edit.creating
              ? "discard"
              : edit.state === "unavailable"
                ? "drop"
                : "cancel",
          )
        }}
      </button>
    </div>
  </form>
</template>
<style scoped lang="scss">
form {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-sm);
  padding: var(--space-md);
  margin-top: var(--space-sm);
  border-radius: var(--radius-control);
  background: var(--color-shade);
  font: var(--font-control);
}
strong {
  color: var(--color-primary);
}
label,
.actions {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  flex-wrap: wrap;
}
input {
  box-sizing: border-box;
  min-width: 0;
  width: 8rem;
  max-width: 100%;
  min-height: var(--control-height);
  border: 1px solid currentColor;
  border-radius: var(--radius-control);
  background: var(--color-background);
  color: var(--color-text);
  font: 1rem var(--font-ui);
  padding-inline: var(--space-sm);
}
p {
  margin: 0;
  line-height: 1.55;
}
[role="alert"],
[role="status"] {
  color: var(--color-warning);
}
button {
  max-width: 100%;
  padding: var(--space-sm) var(--space-md);
  overflow-wrap: anywhere;
  border: 1px solid currentColor;
}
.primary {
  color: var(--color-background);
  background: var(--color-primary);
  &:enabled:hover {
    background: var(--color-accent);
  }
}
</style>
