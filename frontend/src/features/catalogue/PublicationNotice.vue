<script setup lang="ts">
import ReferenceLink from "@/shared/ReferenceLink.vue";
import type { Citation } from "./citationFor";

defineProps<{
  citation: Citation;
  notice: NonNullable<Citation["source"]["notice"]>;
  language: "de" | "en";
}>();
</script>
<template>
  <component
    :is="notice.allowCollapse === true ? 'details' : 'div'"
    class="notice"
  >
    <component
      :is="notice.allowCollapse === true ? 'summary' : 'div'"
      class="heading"
    >
      <span>
        <span class="title" :lang="citation.titleLanguage"
          ><template v-if="citation.number">{{ citation.number }} · </template
          >{{ citation.title?.name }} ({{
            citation.source.publication.year
          }})<template v-if="citation.source.publication.revision">
            · Revision {{ citation.source.publication.revision }}</template
          ></span
        >
        {{ notice.rightsHolder }} · {{ notice.license }}
      </span>
      <svg v-if="notice.allowCollapse" aria-hidden="true" viewBox="0 0 24 24">
        <path d="m6 9 6 6 6-6" />
      </svg>
    </component>
    <p>
      <template v-for="(part, index) in notice[language]" :key="index"
        ><ReferenceLink v-if="part.url" :href="part.url" :language="language">{{
          part.text
        }}</ReferenceLink
        ><template v-else>{{ part.text }}</template></template
      >
    </p>
  </component>
</template>
<style scoped lang="scss">
.notice + .notice {
  margin-top: var(--space-md);
  padding-top: var(--space-md);
  border-top: var(--panel-border);
}
.heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-sm);
  font: var(--font-control);
}
.title {
  display: block;
  color: var(--color-primary);
}
summary {
  cursor: pointer;
  min-height: var(--control-height);
  padding-block: var(--space-xs);
  &::-webkit-details-marker {
    display: none;
  }
}
svg {
  flex: none;
  width: 1.25rem;
  height: 1.25rem;
  margin-inline-end: var(--space-xs);
  fill: none;
  stroke: var(--color-primary);
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}
details[open] svg {
  transform: rotate(180deg);
}
p {
  margin: var(--space-sm) 0 0;
  white-space: pre-line;
  font: 400 0.9375rem / 1.55 var(--font-ui);
}
</style>
