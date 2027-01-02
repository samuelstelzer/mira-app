<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import type {
  EquipmentEditViewModel,
  EquipmentActionViewModel,
} from "./inventoryRowViewModel";

const props = defineProps<{
  title: string;
  conflictingCopy?: string;
  edit: EquipmentEditViewModel;
  writable?: boolean;
  active?: boolean;
}>();
const emit = defineEmits<{ equip: [action: EquipmentActionViewModel] }>();
const pending = computed(
  () => props.edit.state === "saving" || props.edit.state === "unknown",
);
const confirm = ref<HTMLButtonElement>();
onMounted(() => confirm.value?.focus());
const { t: sheet } = useI18n({ useScope: "global" });
const { t } = useI18n({
  useScope: "local",
  messages: {
    de: {
      confirm: "Änderung bestätigen",
      occupied:
        "Nur eine Rüstungsformel kann aktiv sein. Lege zuerst {copy} ab.",
      cancel: "Abbrechen",
      review: "Eingabe erneut prüfen",
      saving: "Vorläufig · wird gespeichert",
      unknown: "Antwort fehlt. Mira prüft den Vorgang erneut.",
      invalid: "Änderung abgelehnt. Bitte prüfe die Wirkung erneut.",
      unavailable: "Dieses Exemplar ist nicht mehr verfügbar.",
      conflict: "Die Ausrüstung hat sich geändert. Prüfe den neuen Stand.",
      before: "Ursprünglich",
      current: "Aktuell",
      discard: "Eingabe verwerfen",
    },
    en: {
      confirm: "Confirm change",
      occupied: "Only one armor formula can be active. Unequip {copy} first.",
      cancel: "Cancel",
      review: "Review change",
      saving: "Provisional · saving",
      unknown: "No reply. Mira will check again.",
      invalid: "Change rejected. Review the effect again.",
      unavailable: "This copy is no longer available.",
      conflict: "Equipment changed. Review the latest values.",
      before: "Originally",
      current: "Now",
      discard: "Discard change",
    },
  },
});
function value(amount?: number) {
  return props.edit.armor ? amount : sheet("distance", { feet: amount });
}
</script>
<template>
  <form @submit.prevent="emit('equip', { kind: 'confirm', item: edit.item })">
    <strong
      >{{ title }} · {{ sheet(edit.equipped ? "equip" : "unequip") }}</strong
    >
    <p v-if="pending" role="status">{{ t(edit.state) }}</p>
    <p v-else-if="conflictingCopy && edit.state !== 'unavailable'" role="alert">
      {{ t("occupied", { copy: conflictingCopy }) }}
    </p>
    <p v-else-if="edit.state !== 'draft'" role="alert">{{ t(edit.state) }}</p>
    <p v-if="edit.state === 'conflict'">
      {{ t("before") }} · {{ value(edit.before) }}<br />{{ t("current") }} ·
      {{ value(edit.current) }}
    </p>
    <p v-if="edit.after !== undefined && edit.state !== 'unavailable'">
      {{ sheet(edit.armor ? "armorClass" : "speed") }} ·
      {{ value(edit.current) }} →
      {{ value(edit.after) }}
    </p>
    <template v-if="!pending">
      <button
        v-if="edit.state === 'draft'"
        ref="confirm"
        type="submit"
        :disabled="!writable"
      >
        {{ t("confirm") }}
      </button>
      <button
        v-else-if="
          edit.state !== 'unavailable' &&
          edit.after !== undefined &&
          active !== edit.equipped
        "
        type="button"
        :disabled="!writable"
        @click="emit('equip', { kind: 'review', item: edit.item })"
      >
        {{ t("review") }}
      </button>
      <button
        type="button"
        :disabled="!writable"
        @click="emit('equip', { kind: 'discard', item: edit.item })"
      >
        {{ t(edit.state === "draft" ? "cancel" : "discard") }}
      </button>
    </template>
  </form>
</template>
<style scoped lang="scss">
form {
  margin-top: var(--space-sm);
  padding: var(--space-md);
  background: var(--color-shade);
  border-radius: var(--radius-control);
  font: var(--font-control);
}
strong {
  color: var(--color-primary);
}
p {
  margin: var(--space-sm) 0 0;
  line-height: 1.5;
}
[role] {
  color: var(--color-warning);
}
button {
  margin: var(--space-sm) var(--space-xs) 0 0;
  border: 1px solid currentColor;
  padding: var(--space-sm) var(--space-md);
  max-width: 100%;
  overflow-wrap: anywhere;
}
</style>
