<script setup lang="ts">
import { useI18n } from "vue-i18n";
import RefreshValue from "@/shared/RefreshValue.vue";
import type { SpellSlotViewModel } from "./spellSlotViewModel";
defineProps<{ pools: SpellSlotViewModel[] }>();
const { t, locale } = useI18n();
</script>

<template>
  <section :aria-label="t('spellSlots')">
    <h2>{{ t("spellSlots") }}</h2>
    <article v-for="group in pools" :key="group.key">
      <h3>
        {{
          t(
            group.pool === "pact"
              ? "pactMagic"
              : group.sources.length > 1
                ? "sharedSlots"
                : "classSlots",
          )
        }}
      </h3>
      <p v-for="(source, index) in group.sources" :key="index">
        <RefreshValue
          :value="
            locale === 'en'
              ? (source.name.en ?? source.name.de)
              : source.name.de
          "
        />
        {{ " " }}<RefreshValue :value="source.edition" />
        <span v-if="group.sources.some((s) => s.recovery !== source.recovery)">
          · <RefreshValue :value="t(source.recovery)"
        /></span>
      </p>
      <p
        v-if="
          group.sources[0] &&
          group.sources.every((s) => s.recovery === group.sources[0]?.recovery)
        "
        class="recovery"
      >
        <RefreshValue :value="t(group.sources[0].recovery)" />
      </p>
      <p v-if="!group.ranks">{{ t("missingSlots") }}</p>
      <p v-else-if="!group.ranks.length">{{ t("noSlots") }}</p>
      <dl v-else>
        <div v-for="row in group.ranks" :key="row.rank">
          <dt>{{ t("slotRank", { rank: row.rank }) }}</dt>
          <dd :class="{ empty: row.remaining === 0 }">
            <RefreshValue :value="row.remaining ?? t('unknownSlots')" />
            <span
              >{{ " "
              }}<RefreshValue :value="row.maximum">{{
                t("ofMaximum", { maximum: row.maximum })
              }}</RefreshValue></span
            >
          </dd>
          <slot
            :rank="row.rank"
            :remaining="row.remaining"
            :maximum="row.maximum"
            :pact-source-id="
              group.pool === 'pact' ? group.sources[0]?.id : undefined
            "
          />
        </div>
      </dl>
      <p
        v-if="group.ranks?.some((row) => row.remaining === null)"
        class="notice"
      >
        {{ t("missingBalance") }}
      </p>
    </article>
  </section>
</template>

<style scoped lang="scss">
section {
  padding: var(--space-md);
  border: var(--panel-border);
  border-radius: var(--radius-panel);
  background: var(--panel-background);
  box-shadow: var(--shadow-panel);
  overflow-wrap: anywhere;
}
h2,
h3,
p,
dl,
dd {
  margin: 0;
}
h2 {
  font: var(--font-message);
  color: var(--color-primary);
}
article {
  margin-top: var(--space-sm);
}
article + article {
  border-top: var(--panel-border);
  padding-top: var(--space-md);
  margin-top: var(--space-md);
}
h3,
dt {
  font: var(--font-control);
}
p {
  font: var(--font-small);
}
.recovery {
  color: var(--color-accent);
}
dl {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 9rem), 1fr));
  gap: var(--space-sm);
  margin-top: var(--space-sm);
}
dl div {
  background: var(--color-shade);
  border-radius: var(--radius-control);
  padding: var(--space-sm) var(--space-md);
}
dt {
  color: var(--color-primary);
}
dd {
  font: var(--font-message);
  font-variant-numeric: tabular-nums;
}
dd span {
  font: var(--font-control);
  color: var(--color-text);
}
.notice,
.empty {
  color: var(--color-warning);
}
.notice {
  margin-top: var(--space-xs);
}
</style>
