<script setup lang="ts">
import { computed, watchEffect } from "vue";
import { useI18n } from "vue-i18n";
import ReferenceLink from "@/shared/ReferenceLink.vue";
import type { Citation } from "./citationFor";
const props = defineProps<{
  citation: Citation;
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
      missing: "Kein Fundort erfasst",
    },
    en: {
      revision: "Revision\u00a0{revision}",
      clarification: "Official clarification",
      summary: "Summary",
      conclusion: "Editorial conclusion",
      pageNumber: "p. {page}",
      missing: "No location recorded",
    },
  },
});
const source = computed(() => props.citation.source);
const location = computed(() => props.citation.location);
watchEffect(() => {
  locale.value = props.language;
});
</script>
<template>
  <p class="citation">
    <ReferenceLink
      row
      :href="location?.url"
      :language="citation.locationLanguage"
    >
      <template v-if="citation.number">{{ citation.number }} · </template>
      <span
        v-if="
          citation.titleLanguage !== language &&
          (!location || citation.titleLanguage !== citation.locationLanguage)
        "
        >{{ citation.titleLanguage.toUpperCase() }} ·
      </span>
      <span :lang="citation.titleLanguage"
        >{{ citation.title?.name }} ({{ source.publication.year }})</span
      >
      <template v-if="source.publication.revision"> · </template>
      <template v-if="source.publication.revision" #ending>
        <span>{{
          t("revision", { revision: source.publication.revision })
        }}</span>
      </template>
      <template #detail>
        <span
          v-if="location"
          class="location"
          :lang="citation.locationLanguage"
        >
          {{
            [
              citation.locationLanguage.toUpperCase(),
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
        <span v-else class="location">{{ t("missing") }}</span>
      </template>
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
.citation {
  margin: 0;
  font: var(--font-control);
  font-size: 0.9375rem;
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
  font: var(--font-small);
  color: var(--color-text);
  margin-top: var(--space-xs);
}
</style>
