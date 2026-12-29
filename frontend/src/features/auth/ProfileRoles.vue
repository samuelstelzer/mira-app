<script setup lang="ts">
import { ref, watch } from "vue";
import { useI18n } from "vue-i18n";

const props = defineProps<{
  player: boolean;
  dungeonMaster: boolean;
  disabled: boolean;
  invalid: boolean;
}>();
defineEmits<{
  change: [update: { player: boolean } | { dungeonMaster: boolean }];
}>();
const first = ref<HTMLInputElement>();
watch(
  () => props.invalid,
  (invalid) => {
    if (invalid) first.value?.focus();
  },
  { flush: "post" },
);
const { t } = useI18n({
  useScope: "local",
  messages: {
    de: {
      roles: "Rollen am Spieltisch",
      player: "Spieler",
      dm: "Spielleitung",
      hint: "Du kannst beide Rollen wählen. Deine Rechte in Mira 1.0.0 bleiben gleich.",
      invalid: "Prüfe deine Rollen und wähle sie erneut aus.",
    },
    en: {
      roles: "Roles at the table",
      player: "Player",
      dm: "Dungeon Master",
      hint: "You can choose both roles. Your access in Mira 1.0.0 stays the same.",
      invalid: "Check your roles and select them again.",
    },
  },
});
</script>
<template>
  <fieldset
    :disabled="disabled"
    :aria-describedby="invalid ? 'role-error role-hint' : 'role-hint'"
  >
    <legend>{{ t("roles") }}</legend>
    <label>
      <input
        ref="first"
        type="checkbox"
        name="player"
        :checked="player"
        @change="
          $emit('change', {
            player: ($event.target as HTMLInputElement).checked,
          })
        "
      />
      {{ t("player") }}
    </label>
    <label>
      <input
        type="checkbox"
        name="dungeonMaster"
        :checked="dungeonMaster"
        @change="
          $emit('change', {
            dungeonMaster: ($event.target as HTMLInputElement).checked,
          })
        "
      />
      {{ t("dm") }}
    </label>
    <p id="role-hint">{{ t("hint") }}</p>
    <p v-if="invalid" id="role-error" role="alert">{{ t("invalid") }}</p>
  </fieldset>
</template>
<style scoped lang="scss">
fieldset {
  margin: 0;
  padding: 0;
  border: 0;
  min-width: 0;
}
legend {
  padding: 0;
  margin-bottom: var(--space-xs);
  font: var(--font-label);
  letter-spacing: var(--tracking-label);
  text-transform: uppercase;
  color: var(--color-primary);
}
label {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  min-height: var(--control-height);
  font: 1rem/1.5 var(--font-ui);
  cursor: pointer;
}
input {
  margin: 0;
  width: 1.25rem;
  height: 1.25rem;
  accent-color: var(--color-primary);
}
input:focus-visible {
  outline: var(--focus-ring);
  outline-offset: 3px;
}
p {
  margin: var(--space-xs) 0 0;
  font: 0.9375rem/1.45 var(--font-ui);
}
[role="alert"] {
  color: var(--color-error);
}
</style>
