<script setup lang="ts">
import { computed, watchEffect } from "vue";
import { useI18n } from "vue-i18n";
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
      minimumValue: "Mindestwert",
      consumption: "Verbrauch",
      required: "Erforderlich",
      notRequired: "Nicht erforderlich",
      unknown: "Unbekannt",
      disputed: "Strittig",
      restricted: "Aus Nutzungsgründen eingeschränkt",
      consumed: "Wird verbraucht",
      retained: "Bleibt erhalten",
      goldPieces: "{amount} GM",
    },
    en: {
      verbal: "Verbal",
      somatic: "Somatic",
      material: "Material",
      minimumValue: "Minimum value",
      consumption: "Consumption",
      required: "Required",
      notRequired: "Not required",
      unknown: "Unknown",
      disputed: "Disputed",
      restricted: "Restricted by usage rights",
      consumed: "Consumed",
      retained: "Retained",
      goldPieces: "{amount} GP",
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
      <dt>{{ t(key) }}</dt>
      <dd :class="components[key]">{{ t(components[key]) }}</dd>
    </div>
    <div>
      <dt>{{ t("material") }}</dt>
      <dd v-if="material.status === 'required'">
        <span v-if="!material.name[language]">DE · </span
        ><span :lang="material.name[language] ? language : 'de'">{{
          material.name[language] ?? material.name.de
        }}</span>
      </dd>
      <dd v-else :class="material.status">{{ t(material.status) }}</dd>
    </div>
    <template v-if="material.status === 'required'">
      <div>
        <dt>{{ t("minimumValue") }}</dt>
        <dd v-if="'goldPieces' in material.minimumValue">
          {{ t("goldPieces", { amount: material.minimumValue.goldPieces }) }}
        </dd>
        <dd v-else :class="material.minimumValue.status">
          {{ t(material.minimumValue.status) }}
        </dd>
      </div>
      <div>
        <dt>{{ t("consumption") }}</dt>
        <dd :class="material.consumption">{{ t(material.consumption) }}</dd>
      </div>
    </template>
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
  display: grid;
  gap: var(--space-xs);
}
div {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  column-gap: var(--space-sm);
}
dt {
  flex: 0 0 7rem;
  font: var(--font-control);
}
dd {
  flex: 1 1 10rem;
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
