<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import type { SpellRowViewModel } from "./spellRowViewModel";
const props = defineProps<{
  source: SpellRowViewModel["sources"][number];
  language: "de" | "en";
  exact?: boolean;
}>();
const { t } = useI18n();
const citation = computed(() => {
  const { publication, locations } = props.source;
  const other = props.language === "de" ? "en" : "de";
  const hasLocation = (language: "de" | "en") => {
    const place = locations[language];
    return place?.section || place?.page || place?.url;
  };
  // Page numbers belong to a particular language edition.
  const locationLanguage =
    !props.exact && !hasLocation(props.language) && hasLocation(other)
      ? other
      : props.language;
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
</script>
<template>
  <p>
    <span v-if="citation.titleLanguage !== language"
      >{{ citation.titleLanguage.toUpperCase() }} ·
    </span>
    <span :lang="citation.titleLanguage"
      >{{ citation.title?.name }} ({{ source.publication.year }})</span
    >
    <span v-if="citation.title?.revision" class="location"
      >{{ citation.titleLanguage.toUpperCase() }} · Revision
      {{ citation.title.revision }}</span
    >
    <span v-if="location" class="location">
      <template v-if="citation.locationLanguage !== citation.titleLanguage"
        >{{ citation.locationLanguage.toUpperCase() }} ·
      </template>
      {{
        [
          location.section,
          location.page && t("pageNumber", { page: location.page }),
        ]
          .filter(Boolean)
          .join(" · ")
      }}
      <a
        v-if="location.url && /^https?:\/\//i.test(location.url)"
        :href="location.url"
        >{{ location.url }}</a
      >
    </span>
  </p>
</template>
<style scoped lang="scss">
p {
  margin: var(--space-xs) 0 0;
}
.location,
a {
  display: block;
  font: var(--font-control);
}
a {
  color: var(--color-accent);
}
</style>
