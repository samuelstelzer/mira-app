<script setup lang="ts">
import { computed, ref, watch, onMounted, onUnmounted } from "vue";
import { useI18n } from "vue-i18n";
import ComponentGlyph from "@/shared/ComponentGlyph.vue";
import type { SpellRowViewModel } from "./spellRowViewModel";

const props = defineProps<{
  components: NonNullable<SpellRowViewModel["components"]>;
  language: "de" | "en";
}>();
const { t } = useI18n();
const material = computed(() => props.components.material);
const wording = computed(() => props.components.displayWording);
const requirements = computed(
  () =>
    [
      { term: "verbal", shape: "voice", status: props.components.verbal },
      { term: "somatic", shape: "hand", status: props.components.somatic },
      { term: "material", shape: "pouch", status: material.value.status },
    ] as const,
);
const required = computed(() =>
  requirements.value.filter((item) => item.status === "required"),
);
const unresolved = computed(() =>
  requirements.value.filter(
    (item) => item.status !== "required" && item.status !== "notRequired",
  ),
);
const controls = ref<HTMLElement>();
const hint = ref<string>();
let pinned = false;
function close() {
  hint.value = undefined;
  pinned = false;
}
function show(term: string) {
  hint.value = term;
  pinned = false;
}
function toggle(term: string) {
  if (hint.value === term && pinned) return close();
  hint.value = term;
  pinned = true;
}
function outside(event: PointerEvent) {
  if (event.target instanceof Node && !controls.value?.contains(event.target))
    close();
}
function dismiss(event: KeyboardEvent) {
  if (event.key === "Escape") close();
}
watch(() => props.components, close);
onMounted(() => {
  document.addEventListener("pointerdown", outside);
  document.addEventListener("keydown", dismiss);
});
onUnmounted(() => {
  document.removeEventListener("pointerdown", outside);
  document.removeEventListener("keydown", dismiss);
});
</script>
<template>
  <div
    v-if="required.length"
    class="signs"
    ref="controls"
    @pointerleave="$event.pointerType === 'mouse' && close()"
  >
    <button
      v-for="{ term, shape } in required"
      :key="term"
      type="button"
      :aria-label="t(term)"
      :aria-expanded="hint === term"
      @pointerenter="$event.pointerType === 'mouse' && show(term)"
      @focus="
        ($event.target as HTMLElement).matches(':focus-visible') && show(term)
      "
      @blur="hint === term && close()"
      @click="toggle(term)"
    >
      <ComponentGlyph :shape="shape" />
    </button>
    <span v-if="hint" role="tooltip">{{ t(hint) }}</span>
  </div>
  <p v-else-if="!unresolved.length">{{ t("noComponents") }}</p>
  <p v-for="{ term, status } in unresolved" :key="term" class="gap">
    {{ t(term) }} · {{ t(status) }}
  </p>
  <template v-if="material.status === 'required'">
    <div class="material">
      <strong :lang="material.name[language] ? language : 'de'"
        ><span v-if="!material.name[language]">DE · </span
        >{{ material.name[language] ?? material.name.de }}</strong
      >
      <span v-if="'goldPieces' in material.minimumValue"
        >{{
          t("atLeast", { amount: material.minimumValue.goldPieces })
        }}&nbsp;<small>{{ t("currency") }}</small></span
      >
      <span
        v-else-if="material.minimumValue.status !== 'notRequired'"
        class="gap"
        >{{ t("minimumValue") }} · {{ t(material.minimumValue.status) }}</span
      >
    </div>
    <p v-if="material.consumption === 'consumed'" class="warning">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M10.4 4.2a1.85 1.85 0 0 1 3.2 0L22 18.6A1.65 1.65 0 0 1 20.55 21H3.45A1.65 1.65 0 0 1 2 18.6Z M12 9v5m0 3v.1"
        /></svg
      >{{ t("consumed") }}
    </p>
    <p v-else-if="material.consumption === 'retained'">{{ t("retained") }}</p>
    <p v-else class="gap">
      {{ t("consumption") }} · {{ t(material.consumption) }}
    </p>
  </template>
  <blockquote v-if="wording" :lang="wording[language] ? language : 'de'">
    <span v-if="!wording[language]">DE · </span
    >{{ wording[language] ?? wording.de }}
  </blockquote>
</template>
<style scoped lang="scss">
.signs {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  margin-left: -10px;
  width: fit-content;
  max-width: 100%;
}
button {
  display: grid;
  place-items: center;
  min-width: 44px;
  min-height: 44px;
  padding: 0;
  outline-offset: -2px;
}
button[aria-expanded="true"] {
  background: color-mix(in srgb, var(--color-accent) 10%, transparent);
}
[role="tooltip"] {
  padding: 0.3rem 0.6rem;
  margin-left: 0.375rem;
  font: var(--font-control);
  background: var(--color-background);
  border: var(--panel-border);
  border-radius: var(--radius-control);
  box-shadow: var(--shadow-panel);
}
.material,
p {
  font: 400 0.9rem/1.5 var(--font-ui);
  color: color-mix(in srgb, var(--color-text) 85%, var(--color-surface));
}
.material {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.22rem 0.65rem;
  margin-top: 0.5rem;
}
strong {
  color: var(--color-text);
  font: 600 1.125rem/1.3 var(--reading-family, var(--font-body));
}
small {
  font: var(--font-label);
}
p {
  margin: 0.25rem 0 0;
}
.gap,
.warning {
  color: var(--color-warning);
}
.warning {
  display: flex;
  align-items: center;
  gap: 0.375rem;
  width: fit-content;
  font: var(--font-control);
  padding: 0.375rem 0.625rem 0.375rem 0.5rem;
  margin-top: 0.5rem;
  border-radius: 0.45rem;
  background: color-mix(in srgb, var(--color-warning) 10%, transparent);
}
.warning svg {
  width: 18px;
  height: 18px;
  flex: none;
  stroke: currentColor;
  fill: none;
  stroke-width: 1.9;
  stroke-linecap: round;
  stroke-linejoin: round;
}
blockquote {
  margin: var(--space-md) 0 0;
  padding-left: var(--space-sm);
  border-left: 2px solid var(--color-primary);
  font-style: italic;
}
</style>
