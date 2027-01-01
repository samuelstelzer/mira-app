<script setup lang="ts">
import { computed, watchEffect } from "vue";
import { useI18n } from "vue-i18n";
import type { PublishedRule } from "./publishedRuleViewModel";
import CreatureValues from "./CreatureValues.vue";
import EquipmentForms from "./EquipmentForms.vue";
import PublishedComponents from "./PublishedComponents.vue";
import { citationFor } from "./citationFor";
import PublishedCitation from "./PublishedCitation.vue";
import PublicationNotice from "./PublicationNotice.vue";

const props = defineProps<{ rule: PublishedRule; language: "de" | "en" }>();
const { locale, t } = useI18n({
  inheritLocale: false,
  useScope: "local",
  messages: {
    de: {
      spell: "Zauber",
      class: "Klasse",
      equipment: "Gegenstand",
      creature: "Monster",
      forms: "Fokusformen",
      rank: "Rang {rank}",
      unknown: "Rang unbekannt",
      die: "Trefferwürfel W{die}",
      original: "Original",
      official: "Offizielle Übersetzung",
      editorial: "Redaktionelle Übersetzung · {credit}",
      sources: "Fundstellen",
      notices: "Herkunft und Lizenz",
      missing: "Keine Fundstelle erfasst.",
      components: "Komponenten",
      only: "Nur Name und Fundstelle sind erfasst.",
    },
    en: {
      spell: "Spell",
      class: "Class",
      equipment: "Item",
      creature: "Monster",
      forms: "Focus forms",
      rank: "Rank {rank}",
      unknown: "Rank unknown",
      die: "Hit die d{die}",
      original: "English original",
      official: "Official translation",
      editorial: "Editorial translation · {credit}",
      sources: "Sources",
      notices: "Source and licence",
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
const citations = computed(() =>
  props.rule.sources.map((source, index, sources) =>
    citationFor(
      source,
      language.value,
      sources.length > 1 ? index + 1 : undefined,
    ),
  ),
);
const notices = computed(() =>
  citations.value.flatMap((citation) =>
    citation.source.notice
      ? [{ citation, notice: citation.source.notice }]
      : [],
  ),
);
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
      <p v-else-if="rule.category === 'spell'">
        {{
          rule.rank === undefined
            ? t("unknown")
            : t("rank", { rank: rule.rank })
        }}
      </p>
    </header>
    <section v-if="rule.profile">
      <CreatureValues :profile="rule.profile" :language="language" />
    </section>
    <section v-if="rule.forms">
      <h2>{{ t("forms") }}</h2>
      <EquipmentForms :forms="rule.forms" :language="language" />
    </section>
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
      <ul v-else :aria-label="t('sources')">
        <li v-for="(citation, index) in citations" :key="index">
          <PublishedCitation :citation="citation" :language="language" />
        </li>
      </ul>
    </section>
    <section v-if="notices.length">
      <h2>{{ t("notices") }}</h2>
      <PublicationNotice
        v-for="({ citation, notice }, index) in notices"
        :key="index"
        :citation="citation"
        :notice="notice"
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
ul {
  margin: 0;
  padding: 0;
  list-style: none;
}
li + li {
  margin-top: var(--space-sm);
  padding-top: var(--space-sm);
  border-top: var(--panel-border);
}
</style>
