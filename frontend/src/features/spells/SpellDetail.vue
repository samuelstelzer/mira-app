<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import SpellPreview from "./SpellPreview.vue";
import type { SpellRowViewModel, PreviewChoice } from "./spellRowViewModel";
import SpellGrant from "./SpellGrant.vue";
import SpellCitation from "./SpellCitation.vue";
import SpellComponents from "./SpellComponents.vue";
import SpellProperties from "./SpellProperties.vue";
import SpellMaterialEvidence from "./SpellMaterialEvidence.vue";

const props = defineProps<{
  spell?: SpellRowViewModel;
  alternatives: SpellRowViewModel[];
  choice?: PreviewChoice;
}>();
const citations = computed(
  () => props.spell?.sources.filter((source) => !source.material) ?? [],
);
const evidence = computed(
  () => props.spell?.sources.filter((source) => source.material) ?? [],
);
defineEmits<{
  close: [];
  switch: [row: SpellRowViewModel];
  choose: [choice: PreviewChoice];
}>();
const { t, locale } = useI18n();
const language = computed(() => (locale.value === "en" ? "en" : "de"));
const back = ref<HTMLButtonElement>();
onMounted(() => back.value?.focus());
defineExpose({ focus: () => back.value?.focus({ preventScroll: true }) });
</script>
<template>
  <article aria-labelledby="spell-title">
    <button ref="back" type="button" @click="$emit('close')">
      <svg
        width="20"
        height="20"
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        aria-hidden="true"
      >
        <path d="M18 10H2m7-7-7 7 7 7" />
      </svg>
      {{ t("spellBack") }}
    </button>
    <template v-if="spell">
      <header>
        <small>{{ t("spellChoice", { edition: spell.edition }) }}</small>
        <h2 id="spell-title">{{ spell.name[language] ?? spell.name.de }}</h2>
        <p>
          {{
            spell.rank === undefined
              ? t("unknownRank")
              : t("rank", { rank: spell.rank })
          }}<template v-if="spell.school">
            · {{ spell.school[language] ?? spell.school.de }}</template
          >
        </p>
      </header>
      <section>
        <SpellGrant
          :spell="spell"
          :alternatives="alternatives"
          :language="language"
          @switch="$emit('switch', $event)"
        />
      </section>
      <SpellPreview
        v-if="spell.casting?.preview"
        :model-value="choice"
        @update:model-value="$emit('choose', $event)"
        :preview="spell.casting.preview"
        :source="spell.sourceName[language] ?? spell.sourceName.de"
        :name="spell.name[language] ?? spell.name.de"
      />
      <SpellProperties
        :base-formula="!!spell.casting?.preview"
        v-if="spell.properties"
        :properties="spell.properties"
        :language="language"
      />
      <section v-if="spell.components" :aria-label="t('components')">
        <small>{{ t("components") }}</small>
        <SpellComponents :components="spell.components" :language="language" />
      </section>
      <section v-if="evidence.length" :aria-label="t('materialEvidence')">
        <small>{{ t("materialEvidence") }}</small>
        <p>{{ t("authority") }}</p>
        <SpellMaterialEvidence
          v-for="(source, index) in evidence"
          :key="index"
          :source="source"
          :language="language"
        />
      </section>
      <section v-if="citations.length">
        <small>{{ t("citation") }}</small>
        <SpellCitation
          v-for="(source, index) in citations"
          :key="index"
          :source="source"
          :language="language"
        />
      </section>
    </template>
    <h2 v-else id="spell-title" role="status">{{ t("spellNotFound") }}</h2>
  </article>
</template>
<style scoped lang="scss">
article {
  min-width: 0;
  background: var(--panel-background);
  border: var(--panel-border);
  border-radius: var(--radius-panel);
  box-shadow: var(--shadow-panel);
  overflow-wrap: anywhere;
  padding: var(--space-sm) clamp(1rem, 3vw, 2rem) var(--space-lg);
  font: var(--font-message);
}
button {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  padding: 0;
}
header,
section {
  border-top: var(--panel-border);
  margin-top: var(--space-md);
  padding-top: var(--space-md);
}
header {
  margin-top: var(--space-sm);
}
small {
  display: block;
  color: var(--color-primary);
  text-transform: uppercase;
  font: var(--font-label);
  letter-spacing: var(--tracking-label);
  margin-bottom: var(--space-xs);
}
h2 {
  font: var(--font-value);
  margin: 0 0 var(--space-xs);
  letter-spacing: var(--tracking-title);
}
p {
  margin: 0;
}
</style>
