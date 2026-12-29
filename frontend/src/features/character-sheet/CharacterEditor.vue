<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import type { CharacterDraftViewModel } from "./characterDraftViewModel";
import { abilityNames } from "@/features/character-sheet/overview/characterSheetViewModel";

const props = defineProps<{ draft: CharacterDraftViewModel }>();
const emit = defineEmits<{
  edit: [draft: CharacterDraftViewModel];
  discard: [];
}>();
const { t } = useI18n({
  useScope: "local",
  messages: {
    de: {
      title: "Figur erfassen",
      name: "Name der Figur",
      missing: "Gib deiner Figur einen Namen.",
      required: "Pflichtfeld",
      scores: "Grundwerte",
      hint: "Trage die Werte vor Boni ein. Unbekannte Werte kannst du frei lassen.",
      status:
        "Dieser Entwurf bleibt nur in diesem Tab. Beim Neuladen oder Schließen geht er verloren.",
      discard: "Entwurf verwerfen",
    },
    en: {
      title: "Enter character",
      name: "Character name",
      missing: "Give your character a name.",
      required: "Required",
      scores: "Base scores",
      hint: "Enter scores before bonuses. Leave unknown scores blank.",
      status:
        "This draft stays in this tab only. Reloading or closing the tab discards it.",
      discard: "Discard draft",
    },
  },
});
const name = ref<HTMLInputElement>();
const touched = ref(false);
const missing = computed(() => touched.value && !props.draft.name?.trim());
onMounted(() => name.value?.focus());
function edit(field: keyof CharacterDraftViewModel, event: Event) {
  if (event.target instanceof HTMLInputElement)
    emit("edit", { ...props.draft, [field]: event.target.value });
}
</script>

<template>
  <main>
    <section>
      <h1>{{ t("title") }}</h1>
      <label for="character-name"
        >{{ t("name") }} <span>{{ t("required") }}</span></label
      >
      <input
        ref="name"
        id="character-name"
        autocomplete="off"
        required
        :value="draft.name"
        :aria-invalid="missing"
        :aria-describedby="missing ? 'name-error' : undefined"
        @input="edit('name', $event)"
        @blur="touched = true"
        @keydown.enter="touched = true"
      />
      <p v-if="missing" id="name-error" role="alert">{{ t("missing") }}</p>
      <h2 id="base-scores">{{ t("scores") }}</h2>
      <p id="score-help">{{ t("hint") }}</p>
      <div
        class="scores"
        role="group"
        aria-labelledby="base-scores"
        aria-describedby="score-help"
      >
        <label v-for="ability in abilityNames" :key="ability"
          >{{ t("ability." + ability + ".label") }}
          <input
            autocomplete="off"
            inputmode="numeric"
            :value="draft[ability]"
            @input="edit(ability, $event)"
          />
        </label>
      </div>
      <footer>
        <p>{{ t("status") }}</p>
        <button type="button" @click="$emit('discard')">
          {{ t("discard") }}
        </button>
      </footer>
    </section>
  </main>
</template>

<style scoped lang="scss">
main {
  padding: clamp(1rem, 5dvh, 4rem) var(--page-gutter) var(--space-md);
}
section {
  max-width: 38rem;
  margin: auto;
  padding: clamp(1rem, 4vw, 2rem);
  background: var(--panel-background);
  border: var(--panel-border);
  border-radius: var(--radius-panel);
  box-shadow: var(--shadow-panel);
  overflow-wrap: anywhere;
}
h1 {
  font: var(--font-title);
  margin: 0 0 var(--space-lg);
}
h2 {
  font: var(--font-message);
  color: var(--color-primary);
  margin: var(--space-lg) 0 var(--space-xs);
}
p {
  font: 0.9375rem/1.5 var(--font-ui);
  margin: 0;
}
label {
  font: var(--font-control);
  display: block;
}
span {
  font: var(--font-small);
  margin-left: var(--space-xs);
  color: var(--color-primary);
}
input {
  display: block;
  box-sizing: border-box;
  width: 100%;
  min-height: var(--control-height);
  margin-top: var(--space-xs);
  padding: var(--space-xs) var(--space-sm);
  font: 1rem/1.4 var(--font-ui);
  color: inherit;
  background: var(--color-background);
  border: var(--panel-border);
  border-radius: var(--radius-control);
}
[aria-invalid="true"] {
  border-color: var(--color-error);
}
[role="alert"] {
  margin-top: var(--space-xs);
  color: var(--color-error);
}
.scores {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--space-md);
  margin-top: var(--space-md);
}
@media (max-width: 32rem) {
  .scores {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    column-gap: var(--space-sm);
  }
}
.scores label {
  display: flex;
  flex-direction: column;
  justify-content: end;
}
.scores input {
  font: 1.5rem/1.2 var(--font-body);
  text-align: center;
}
footer {
  margin-top: var(--space-lg);
  border-top: var(--panel-border);
  padding-top: var(--space-md);
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-md);
  align-items: center;
}
footer p {
  flex: 1 1 14rem;
  font: var(--font-small);
}
button {
  padding: var(--space-sm) var(--space-md);
  border: 1px solid currentColor;
  overflow-wrap: anywhere;
}
</style>
