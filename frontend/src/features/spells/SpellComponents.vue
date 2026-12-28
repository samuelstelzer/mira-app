<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import type { SpellRowViewModel } from "./spellRowViewModel";

const props = defineProps<{
  components: NonNullable<SpellRowViewModel["components"]>;
  language: "de" | "en";
}>();
const { t } = useI18n();
const material = computed(() => props.components.material);
const wording = computed(() => props.components.displayWording);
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
        {{ material.name[language] ?? material.name.de }}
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
    {{ wording[language] ?? wording.de }}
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
