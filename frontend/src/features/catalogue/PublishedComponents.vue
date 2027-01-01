<script setup lang="ts">
import { computed, watchEffect } from "vue";
import { useI18n } from "vue-i18n";
import ComponentGlyph from "@/shared/ComponentGlyph.vue";
import type { PublishedRule } from "./publishedRuleViewModel";

const props = defineProps<{
  components: NonNullable<PublishedRule["components"]>;
  language: "de" | "en";
}>();
const { t, locale } = useI18n({
  inheritLocale: false,
  useScope: "local",
  messages: {
    de: {
      verbal: "Verbal",
      somatic: "Gesten",
      material: "Material",
      minimum: {
        notRequired: "Kein Mindestwert",
        unknown: "Mindestwert unbekannt",
        disputed: "Mindestwert strittig",
        restricted: "Mindestwert aus Nutzungsgründen eingeschränkt",
      },
      use: {
        unknown: "Verbrauch unbekannt",
        disputed: "Verbrauch strittig",
        restricted: "Verbrauch aus Nutzungsgründen eingeschränkt",
        consumed: "Wird verbraucht",
        retained: "Bleibt erhalten",
      },
      required: "Erforderlich",
      notRequired: "Nicht erforderlich",
      unknown: "Unbekannt",
      disputed: "Strittig",
      restricted: "Aus Nutzungsgründen eingeschränkt",
      atLeast: "Mindestens {amount}",
      currency: "GM",
    },
    en: {
      verbal: "Verbal",
      somatic: "Somatic",
      material: "Material",
      minimum: {
        notRequired: "No minimum value",
        unknown: "Minimum value unknown",
        disputed: "Minimum value disputed",
        restricted: "Minimum value restricted by usage rights",
      },
      use: {
        unknown: "Consumption unknown",
        disputed: "Consumption disputed",
        restricted: "Consumption restricted by usage rights",
        consumed: "Consumed",
        retained: "Retained",
      },
      required: "Required",
      notRequired: "Not required",
      unknown: "Unknown",
      disputed: "Disputed",
      restricted: "Restricted by usage rights",
      atLeast: "At least {amount}",
      currency: "GP",
    },
  },
});
const material = computed(() => props.components.material);
const wording = computed(() => props.components.displayWording);
watchEffect(() => {
  locale.value = props.language;
});
</script>
<template>
  <dl>
    <div v-for="key in ['verbal', 'somatic'] as const" :key="key">
      <dt>
        <ComponentGlyph :shape="key === 'verbal' ? 'voice' : 'hand'" />{{
          t(key)
        }}
      </dt>
      <dd :class="components[key]">{{ t(components[key]) }}</dd>
    </div>
    <div>
      <dt><ComponentGlyph shape="pouch" />{{ t("material") }}</dt>
      <dd v-if="material.status === 'required'">
        <span v-if="!material.name[language]">DE · </span
        ><span :lang="material.name[language] ? language : 'de'">{{
          material.name[language] ?? material.name.de
        }}</span>
      </dd>
      <dd v-else :class="material.status">{{ t(material.status) }}</dd>
      <dd v-if="material.status === 'required'" class="details">
        <span v-if="'goldPieces' in material.minimumValue"
          >{{
            t("atLeast", { amount: material.minimumValue.goldPieces })
          }}&nbsp;<small>{{ t("currency") }}</small></span
        >
        <span v-else :class="material.minimumValue.status">{{
          t(`minimum.${material.minimumValue.status}`)
        }}</span>
        <span
          ><span class="separator" aria-hidden="true"> · </span
          ><span :class="material.consumption">{{
            t(`use.${material.consumption}`)
          }}</span></span
        >
      </dd>
    </div>
  </dl>
  <blockquote v-if="wording" :lang="wording[language] ? language : 'de'">
    <span v-if="!wording[language]">DE · </span
    >{{ wording[language] ?? wording.de }}
  </blockquote>
</template>
<style scoped lang="scss">
dl,
dd {
  margin: 0;
}
dl {
  container-type: inline-size;
}
div {
  display: grid;
  grid-template-columns: 7.7rem minmax(0, 1fr);
  column-gap: 0.6rem;
  overflow-wrap: anywhere;
}
div + div {
  margin-top: 0.45rem;
  padding-top: 0.45rem;
  border-top: 1px solid color-mix(in srgb, var(--color-text) 14%, transparent);
}
dt {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  align-self: start;
  font: var(--font-control);
}
.details,
.notRequired {
  color: color-mix(in srgb, var(--color-text) 85%, var(--color-surface));
}
.details {
  grid-column: 2;
  font: 400 0.875rem/1.5 var(--font-ui);
  margin-top: 0.25rem;
}
small {
  font: var(--font-label);
}
.consumed {
  font-weight: 600;
}
.separator {
  color: var(--color-primary);
  white-space: pre;
}
@container (max-width: 26rem) {
  div {
    grid-template-columns: 6.25rem minmax(0, 1fr);
    column-gap: 0.5rem;
  }
  .details {
    grid-column: 1/-1;
    margin-left: 2rem;
    display: grid;
  }
  .separator {
    display: none;
  }
}
@container (max-width: 13rem) {
  div {
    grid-template-columns: minmax(0, 1fr);
  }
  dd {
    margin-left: 2rem;
  }
}
.unknown,
.disputed,
.restricted {
  color: var(--color-warning);
}
blockquote {
  margin: var(--space-md) 0 0;
  padding-left: var(--space-sm);
  border-left: 2px solid var(--color-primary);
  font-style: italic;
}
</style>
