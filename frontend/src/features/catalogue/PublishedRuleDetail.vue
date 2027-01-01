<script setup lang="ts">
import { computed, watchEffect } from "vue";
import { useI18n } from "vue-i18n";
import type { PublishedRule } from "./publishedRuleViewModel";
import PublishedComponents from "./PublishedComponents.vue";
import PublishedCitation from "./PublishedCitation.vue";

const props = defineProps<{ rule: PublishedRule; language: "de" | "en" }>();
const { locale, t } = useI18n({
  inheritLocale: false,
  useScope: "local",
  messages: {
    de: {
      spell: "Zauber",
      class: "Klasse",
      rank: "Rang {rank}",
      unknown: "Rang unbekannt",
      die: "Trefferwürfel W{die}",
      original: "Original",
      official: "Offizielle Übersetzung",
      editorial: "Redaktionelle Übersetzung · {credit}",
      sources: "Fundstellen",
      missing: "Keine Fundstelle erfasst.",
      components: "Komponenten",
      only: "Nur Name und Fundstelle sind erfasst.",
    },
    en: {
      spell: "Spell",
      class: "Class",
      rank: "Rank {rank}",
      unknown: "Rank unknown",
      die: "Hit die d{die}",
      original: "English original",
      official: "Official translation",
      editorial: "Editorial translation · {credit}",
      sources: "Sources",
      missing: "No citation recorded.",
      components: "Components",
      only: "Only the name and citation are recorded.",
    },
  },
});
watchEffect(() => {
  locale.value = props.language;
});
const language = computed(() => props.language);
const other = computed(() => (language.value === "en" ? "de" : "en"));
const name = computed(() =>
  props.rule[language.value] ? language.value : other.value,
);
const wording = computed(() =>
  props.rule.description?.[language.value] ? language.value : other.value,
);
</script>
<template>
  <article aria-labelledby="rule-name" :lang="language">
    <header>
      <p>{{ t(rule.category) }} · {{ rule.edition }}</p>
      <h1 id="rule-name">
        <span :lang="name">{{ rule[name] }}</span>
        <small v-if="name !== language">{{ name.toUpperCase() }}</small>
      </h1>
      <p v-if="rule.category === 'class'">
        {{ t("die", { die: rule.hitDie }) }}
      </p>
      <p
        v-else-if="
          rule.rank === undefined &&
          !rule.components &&
          !rule.description &&
          rule.sources.length
        "
      >
        {{ t("only") }}
      </p>
      <p v-else>
        {{
          rule.rank === undefined
            ? t("unknown")
            : t("rank", { rank: rule.rank })
        }}
      </p>
    </header>
    <section v-if="rule.components">
      <h2>{{ t("components") }}</h2>
      <PublishedComponents :components="rule.components" :language="language" />
    </section>
    <section v-if="rule.description?.[wording]">
      <h2>
        {{
          wording === "en"
            ? t("original")
            : rule.editorialCredit
              ? t("editorial", { credit: rule.editorialCredit })
              : t("official")
        }}<template v-if="wording !== language">
          · {{ wording.toUpperCase() }}</template
        >
      </h2>
      <p :lang="wording">{{ rule.description[wording] }}</p>
    </section>
    <section>
      <h2>{{ t("sources") }}</h2>
      <p v-if="!rule.sources.length">{{ t("missing") }}</p>
      <PublishedCitation
        v-for="(source, index) in rule.sources"
        :key="index"
        :source="source"
        :language="language"
      />
    </section>
  </article>
</template>
<style scoped lang="scss">
article {
  font: var(--font-reading);
  background: var(--panel-background);
  border: var(--panel-border);
  border-radius: var(--radius-panel);
  box-shadow: var(--shadow-panel);
  padding: clamp(1rem, 4vw, 2rem);
}
h1,
h2,
p {
  margin: 0;
}
h1 {
  hyphens: auto;
  font: var(--font-reading-title);
  letter-spacing: var(--tracking-title);
  margin: var(--space-xs) 0;
}
header p {
  font: var(--font-control);
  color: var(--color-primary);
}
section {
  border-top: var(--panel-border);
  padding-top: var(--space-md);
  margin-top: var(--space-md);
}
h2,
small {
  font: var(--font-label);
  color: var(--color-accent);
  margin-bottom: var(--space-sm);
}
small {
  vertical-align: middle;
  letter-spacing: normal;
}
section p {
  white-space: pre-line;
}
</style>
