<script setup lang="ts">
import { computed, watchEffect } from "vue";
import { useI18n } from "vue-i18n";
import ReferenceLink from "@/shared/ReferenceLink.vue";
import type { PublishedRule } from "./publishedRuleViewModel";
const props = defineProps<{
  source: PublishedRule["sources"][number];
  language: "de" | "en";
}>();
const { t, locale } = useI18n({
  inheritLocale: false,
  useScope: "local",
  messages: {
    de: {
      revision: "Revision\u00a0{revision}",
      clarification: "Offizielle Klarstellung",
      summary: "Zusammenfassung",
      conclusion: "Redaktioneller Schluss",
      pageNumber: "S. {page}",
    },
    en: {
      revision: "Revision\u00a0{revision}",
      clarification: "Official clarification",
      summary: "Summary",
      conclusion: "Editorial conclusion",
      pageNumber: "p. {page}",
    },
  },
});
const citation = computed(() => {
  const { publication, locations } = props.source;
  const other = props.language === "de" ? "en" : "de";
  const hasLocation = (language: "de" | "en") => {
    const place = locations[language];
    return place?.section || place?.page || place?.url;
  };
  // Page numbers belong to a particular language edition.
  const locationLanguage =
    !hasLocation(props.language) && hasLocation(other) ? other : props.language;
  const titleLanguage = publication.translations[locationLanguage]
    ? locationLanguage
    : locationLanguage === "de"
      ? "en"
      : "de";
  return {
    title: publication.translations[titleLanguage],
    titleLanguage,
    location: locations[locationLanguage],
    locationLanguage,
  };
});
const location = computed(() => citation.value.location);
watchEffect(() => {
  locale.value = props.language;
});
</script>
<template>
  <p>
    <ReferenceLink
      row
      :href="location?.url"
      :language="citation.locationLanguage"
    >
      <span v-if="citation.titleLanguage !== language"
        >{{ citation.titleLanguage.toUpperCase() }} ·
      </span>
      <span :lang="citation.titleLanguage"
        >{{ citation.title?.name }} ({{ source.publication.year }})</span
      >
      <template v-if="source.publication.revision">
        ·
        {{ t("revision", { revision: source.publication.revision }) }}</template
      >
      <span v-if="location" class="location" :lang="citation.locationLanguage">
        <template v-if="citation.locationLanguage !== language"
          >{{ citation.locationLanguage.toUpperCase() }} ·
        </template>
        {{
          [
            location.section,
            location.page &&
              t(
                "pageNumber",
                { page: location.page },
                { locale: citation.locationLanguage },
              ),
          ]
            .filter(Boolean)
            .join(" · ")
        }}
      </span>
    </ReferenceLink>
  </p>
  <div v-for="(note, index) in source.notes" :key="index" class="note">
    <strong>{{ t(note.kind) }} · {{ note.credit }}</strong>
    <p>{{ note[language] }}</p>
  </div>
</template>
<style scoped lang="scss">
p {
  margin: var(--space-xs) 0 0;
}
.note {
  margin: var(--space-md) 0;
  padding-left: var(--space-sm);
  border-left: 2px solid var(--color-accent);
}
strong {
  color: var(--color-primary);
  font: var(--font-control);
}
.location {
  display: block;
  font: var(--font-control);
}
</style>
