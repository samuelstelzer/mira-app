<script setup lang="ts">
import { computed } from "vue";
import { externalReference } from "./externalReference";

const props = withDefaults(
  defineProps<{
    href?: string;
    language: "de" | "en";
    kind?: "internal" | "external" | "download";
    row?: boolean;
  }>(),
  { kind: "external" },
);

const target = computed(() => {
  const { href, kind } = props;
  if (kind === "external") return externalReference(href);
  if (!href || /[\s\\]/u.test(href)) return;
  if (!/^\/(?!\/)/.test(href) && !(kind === "internal" && /^#.+/.test(href)))
    return;
  return { href, pdf: /^\/[^?#]*\.pdf(?:[?#]|$)/i.test(href) };
});
</script>

<template>
  <a
    v-if="target"
    :href="target.href"
    :download="kind === 'download' ? '' : undefined"
    :class="{ row }"
  >
    <span v-if="target.pdf && !row" class="format">PDF</span>
    <span class="label">
      <slot />
      <span v-if="row && target.pdf" class="ending"
        ><slot name="ending" /><span class="format">PDF</span></span
      >
      <slot v-else name="ending" />
      <slot name="detail" /> </span
    ><span v-if="kind !== 'internal'" class="mark">
      <svg aria-hidden="true" viewBox="0 0 24 24">
        <path
          v-if="kind === 'external'"
          d="M14 4h6v6 M20 4 10 14 M10 5H4v15h15v-6"
        />
        <path v-else d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5" />
      </svg>
      <span class="spoken" :lang="language">
        {{
          kind === "download"
            ? language === "de"
              ? "herunterladen"
              : "download"
            : language === "de"
              ? "externer Link"
              : "external link"
        }}
      </span>
    </span>
  </a>
  <template v-else>
    <slot />
    <slot name="ending" />
    <slot name="detail" />
  </template>
</template>

<style scoped lang="scss">
a {
  color: var(--color-accent);
  text-decoration: none;
  overflow-wrap: anywhere;
}
.label {
  text-decoration: underline;
  text-underline-offset: 0.18em;
}
a:hover .label {
  text-decoration-thickness: 2px;
}
.mark {
  white-space: nowrap;
  &::before {
    content: "\2060";
  }
}
svg {
  width: 1em;
  height: 1em;
  margin-inline-start: 0.25em;
  vertical-align: -0.12em;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.format {
  display: inline-block;
  margin-inline-end: var(--space-xs);
  color: var(--color-primary);
  font: var(--font-label);
  border: var(--panel-border);
  border-radius: 0.25rem;
  padding: 0.1rem 0.3rem;
}
.row {
  display: flex;
  gap: var(--space-sm);
  align-items: center;
  min-height: var(--control-height);
  .label {
    flex: 1;
    min-width: 0;
  }
  .ending {
    display: inline-block;
    max-width: 100%;
    text-decoration: inherit;
  }
  .format {
    margin-inline: var(--space-xs) 0;
  }
  svg {
    margin: 0;
  }
  .mark {
    display: flex;
  }
}
.spoken {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
</style>
