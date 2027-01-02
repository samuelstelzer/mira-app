<script setup lang="ts">
import { ref, watch } from "vue";
import { useI18n } from "vue-i18n";

defineProps<{
  loadedAt: Date;
  connection: "connected" | "disconnected" | "uncertain";
  refreshing: boolean;
  hasDraft?: boolean;
}>();
const emit = defineEmits<{ refresh: [] }>();
const { t, locale } = useI18n();
const expanded = ref(false);
const trigger = ref<HTMLButtonElement>();
const panel = ref<HTMLElement>();
watch(expanded, (open, _, cleanup) => {
  if (!open) return;
  function dismiss(event: Event) {
    if (event.target instanceof Node && !panel.value?.contains(event.target))
      expanded.value = false;
  }
  document.addEventListener("pointerdown", dismiss, true);
  document.addEventListener("focusin", dismiss, true);
  cleanup(() => {
    document.removeEventListener("pointerdown", dismiss, true);
    document.removeEventListener("focusin", dismiss, true);
  });
});

function close() {
  expanded.value = false;
  trigger.value?.focus();
}
function refresh() {
  close();
  emit("refresh");
}
</script>

<template>
  <aside ref="panel" :aria-label="t('connection')" @keydown.esc="close">
    <button
      ref="trigger"
      type="button"
      :aria-expanded="expanded"
      :class="{ warning: connection !== 'connected' }"
      @click="expanded = !expanded"
    >
      <span class="dot" aria-hidden="true"></span>
      <span v-if="refreshing" role="status">{{ t("refreshing") }}</span>
      <span v-else>{{ t(connection) }}</span>
      <svg
        class="chevron"
        width="16"
        height="16"
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        stroke-width="1.6"
        aria-hidden="true"
      >
        <path d="m3 6 5 5 5-5" />
      </svg>
    </button>
    <div v-if="expanded" class="details">
      <dl>
        <dt>{{ t("connection") }}</dt>
        <dd>{{ t(connection) }}</dd>
        <dt>{{ t("lastRead") }}</dt>
        <dd>
          <time :datetime="loadedAt.toISOString()">{{
            loadedAt.toLocaleString(locale, {
              dateStyle: "medium",
              timeStyle: "medium",
            })
          }}</time>
        </dd>
        <dt>{{ t("lastSave") }}</dt>
        <dd>{{ t("unknown") }}</dd>
        <dt>{{ t("pending") }}</dt>
        <dd>{{ t(hasDraft ? "draft" : "none") }}</dd>
      </dl>
      <button type="button" :disabled="refreshing" @click="refresh">
        {{ t("refresh") }}
      </button>
    </div>
  </aside>
</template>

<style scoped lang="scss">
aside {
  min-width: 0;
  overflow-wrap: anywhere;
}
button[aria-expanded] {
  display: flex;
  gap: 0.38rem;
  align-items: center;
  margin-left: auto;
  padding: 0 var(--space-sm);
  color: var(--color-success);
  &.warning {
    color: var(--color-warning);
  }
  &[aria-expanded="true"] .chevron {
    transform: rotate(180deg);
  }
  svg {
    flex-shrink: 0;
  }
}
.details {
  position: absolute;
  top: calc(100% + 0.35rem);
  right: var(--page-gutter);
  width: min(22rem, 100% - 2 * var(--page-gutter));
  box-sizing: border-box;
  z-index: 20;
  padding: var(--space-md);
  border-radius: var(--radius-panel);
  border: var(--panel-border);
  background: var(--color-surface);
  box-shadow: var(--shadow-panel);
  font: var(--font-control);
  button {
    border: 1px solid currentColor;
    padding: var(--space-xs) var(--space-md);
    width: 100%;
  }
}
dl {
  margin: 0 0 var(--space-md);
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: var(--space-sm);
}
dt {
  color: var(--color-primary);
}
dd {
  margin: 0;
  text-align: right;
}
.dot {
  width: 0.5rem;
  height: 0.5rem;
  border-radius: 50%;
  flex: none;
  background: currentColor;
}
@media (max-width: 470px) {
  button[aria-expanded] {
    padding: 0 0.25rem;
    gap: 0.22rem;
  }
}
</style>
