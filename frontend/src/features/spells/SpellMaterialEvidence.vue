<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import type { SpellRowViewModel } from "./spellRowViewModel";
import SpellCitation from "./SpellCitation.vue";

const props = defineProps<{
  source: SpellRowViewModel["sources"][number];
  language: "en" | "de";
}>();
const { t } = useI18n();
const material = computed(() => props.source.material);
const germanLocation = computed(() => {
  const location = props.source.locations.de;
  return location?.section || location?.page || location?.url;
});
</script>
<template>
  <section v-if="material" :aria-label="t(material.kind)">
    <h3>{{ t(material.kind) }}</h3>
    <SpellCitation :source="source" language="en" exact />
    <p lang="en" class="wording">{{ material.wordingEn }}</p>
    <template v-if="material.clarificationEn">
      <h4>{{ t("clarification") }}</h4>
      <p lang="en">{{ material.clarificationEn }}</p>
    </template>
    <template v-if="material.publishedTranslationDe">
      <h4>{{ t("publishedTranslation") }}</h4>
      <SpellCitation :source="source" language="de" exact />
      <p lang="de" class="wording">{{ material.publishedTranslationDe }}</p>
    </template>
    <template v-else-if="germanLocation">
      <h4>{{ t("citation") }} · DE</h4>
      <SpellCitation :source="source" language="de" exact />
    </template>
    <template v-if="material.editorialTranslationDe">
      <h4>{{ t("editorialTranslation") }} · DE</h4>
      <p lang="de">{{ material.editorialTranslationDe }}</p>
    </template>
    <template v-if="material.summary">
      <h4>{{ t("summary") }}</h4>
      <p :lang="material.summary[language] ? language : 'de'">
        {{ material.summary[language] ?? material.summary.de }}
      </p>
    </template>
    <aside v-if="material.conclusion">
      <h4>{{ t("conclusion") }}</h4>
      <p :lang="material.conclusion[language] ? language : 'de'">
        {{ material.conclusion[language] ?? material.conclusion.de }}
      </p>
      <small>{{
        t("supportedBy", {
          basis: t(material.clarificationEn ? "basisBoth" : "basisText"),
          title: source.publication.translations.en?.name,
        })
      }}</small>
    </aside>
  </section>
</template>
<style scoped lang="scss">
section {
  margin-top: var(--space-lg);
  padding-top: var(--space-md);
  border-top: var(--panel-border);
}
h3,
h4 {
  font: var(--font-control);
  margin: 0;
  color: var(--color-primary);
}
h4 {
  margin-top: var(--space-md);
}
p {
  margin: var(--space-xs) 0 0;
}
.wording {
  font-style: italic;
  padding-left: var(--space-sm);
  border-left: 2px solid var(--color-primary);
}
aside {
  background: var(--color-shade);
  padding: var(--space-sm);
  margin-top: var(--space-md);
  border-radius: var(--radius-control);
  h4 {
    margin: 0;
    color: var(--color-accent);
  }
}
small {
  display: block;
  font: var(--font-control);
  margin-top: var(--space-xs);
}
</style>
