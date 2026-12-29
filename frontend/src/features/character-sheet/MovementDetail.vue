<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import RefreshValue from "@/shared/RefreshValue.vue";
import type { MovementViewModel } from "./movementViewModel";
import { signedBonus } from "./signedBonus";

const props = defineProps<{
  movement: MovementViewModel;
  speedFeet: number;
  detail: string;
  speedLink: string;
}>();
defineEmits<{ back: []; open: [itemId: string, event: MouseEvent] }>();
const { t } = useI18n();
const source = computed(() =>
  props.movement.sources.find((s) => s.itemId === props.detail),
);
const heading = ref<HTMLHeadingElement>();
const links = ref<HTMLAnchorElement[]>([]);
function focus(itemId?: string) {
  const link = links.value.find((el) => el.dataset.item === itemId);
  (link ?? heading.value)?.focus({ preventScroll: true });
}
defineExpose({ focus });
</script>

<template>
  <aside aria-labelledby="movement-title">
    <button type="button" @click="$emit('back')">
      <svg
        width="18"
        height="18"
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        aria-hidden="true"
      >
        <path d="M18 10H2m7-7-7 7 7 7" /></svg
      >{{ t("back") }}
    </button>
    <h2 tabindex="-1" ref="heading" id="movement-title">
      {{
        detail === "walking"
          ? t("walking")
          : t(source?.boots ? "boots" : "equipment")
      }}
    </h2>
    <template v-if="detail === 'walking'">
      <p class="total">
        <RefreshValue :value="speedFeet">{{
          t("distance", { feet: speedFeet })
        }}</RefreshValue>
      </p>
      <p class="row">
        {{ t("speciesBase") }}
        <strong>{{ t("distance", { feet: movement.baseFeet }) }}</strong>
      </p>
      <template v-for="active in [true, false]" :key="String(active)">
        <h3 v-if="!active && movement.sources.some((s) => !s.active)">
          {{ t("excluded") }}
        </h3>
        <a
          v-for="item in movement.sources.filter((s) => s.active === active)"
          :key="item.itemId"
          ref="links"
          :class="['row', { inactive: !active }]"
          :data-item="item.itemId"
          :href="speedLink + '&item=' + item.itemId"
          @click="$emit('open', item.itemId, $event)"
        >
          <span
            >{{ t(item.boots ? "boots" : "equipment") }}
            <small v-if="movement.sources.length > 1"
              >{{ t("instance") }} · {{ item.itemId }}</small
            >
          </span>
          <strong
            >{{ t("distance", { feet: signedBonus(item.feet) }) }}
            <span aria-hidden="true">›</span></strong
          >
        </a>
      </template>
      <p v-if="movement.flyingFeet !== undefined" class="row flight">
        {{ t("flying") }}
        <strong>{{ t("distance", { feet: movement.flyingFeet }) }}</strong>
      </p>
    </template>
    <template v-else-if="source">
      <p class="status">
        <RefreshValue :value="source.active">{{
          t(source.active ? "equipped" : "unequipped")
        }}</RefreshValue>
      </p>
      <p class="row">
        {{ t("walking") }}
        <strong>{{ t("distance", { feet: signedBonus(source.feet) }) }}</strong>
      </p>
      <p v-if="!source.active">{{ t("notIncluded") }}</p>
      <p class="instance">
        {{ t("instance") }}<small>{{ source.itemId }}</small>
      </p>
    </template>
    <p v-else role="status">{{ t("sourceMissing") }}</p>
  </aside>
</template>

<style scoped lang="scss">
aside {
  background: var(--panel-background);
  border: var(--panel-border);
  border-radius: var(--radius-panel);
  box-shadow: var(--shadow-panel);
  padding: var(--space-md) clamp(1rem, 2vw, 2rem) var(--space-xl);
  overflow-wrap: anywhere;
}
button,
.row {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
}
button {
  padding-inline: var(--space-xs) var(--space-md);
}
h2 {
  margin: var(--space-lg) 0 var(--space-xs);
  font: var(--font-value);
  &:focus-visible {
    outline: var(--focus-ring);
    outline-offset: 3px;
  }
}
h3,
.instance {
  margin: var(--space-xl) 0 var(--space-sm);
  color: var(--color-primary);
  font: var(--font-label);
}
p {
  margin: 0;
  font: var(--font-control);
}
.total,
.status {
  color: var(--color-primary);
  font: var(--font-value);
  margin-bottom: var(--space-lg);
}
.status {
  font: var(--font-message);
}
.row {
  justify-content: space-between;
  flex-wrap: wrap;
  padding: var(--space-md) 0;
  border-top: var(--panel-border);
  font: var(--font-control);
  strong {
    font: var(--font-message);
  }
}
a {
  color: var(--color-accent);
  text-decoration: none;
  > span {
    flex: 1 1 5rem;
    min-width: 0;
    text-decoration: underline;
    text-underline-offset: 0.25em;
  }
  &:hover {
    background: var(--color-hover);
  }
  &:focus {
    outline: var(--focus-ring);
    outline-offset: 3px;
  }
}
small {
  display: block;
  font: var(--font-small);
  margin-top: var(--space-xs);
  color: var(--color-text);
}
.flight {
  margin-top: var(--space-lg);
}
.inactive {
  color: var(--color-text);
}
</style>
