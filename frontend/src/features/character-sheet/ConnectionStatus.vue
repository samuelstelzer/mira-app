<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";

defineProps<{
  loadedAt: Date;
  pending?: number;
  savedAt?: Date;
  connection: "connected" | "disconnected" | "uncertain";
  refreshing: boolean;
  hasDraft?: boolean;
  correction?: "correctionPending" | "correctionDraft";
}>();
const emit = defineEmits<{ refresh: [] }>();
const { t, locale } = useI18n();
const expanded = ref(false);
const trigger = ref<HTMLButtonElement>();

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
  <aside :aria-label="t('connection')" @keydown.esc="close">
    <button
      ref="trigger"
      type="button"
      :aria-expanded="expanded"
      :class="{ warning: connection !== 'connected' }"
      @click="expanded = !expanded"
    >
      <svg
        width="20"
        height="20"
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        stroke-width="1.7"
        stroke-linecap="round"
        aria-hidden="true"
      >
        <circle cx="10" cy="10" r="8" />
        <path v-if="connection !== 'connected'" d="M10 6v5m0 3v.1" />
        <path v-else-if="refreshing" d="M10 5v5l3 2" />
        <path v-else d="m6 10 3 3 5-6" />
      </svg>
      <span v-if="refreshing" role="status">{{ t("refreshing") }}</span>
      <span v-else
        >{{ t(connection)
        }}<template v-if="pending">
          · {{ t("pending") }} ({{ pending }})</template
        ></span
      >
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
        <dd>{{ savedAt?.toLocaleString(locale) ?? t("unknown") }}</dd>
        <dt>{{ t("pending") }}</dt>
        <dd>
          {{
            [
              pending ? t("unconfirmedSave") + " (" + pending + ")" : "",
              hasDraft ? t("draft") : "",
              correction ? t(correction) : "",
            ]
              .filter(Boolean)
              .join(" · ") || t("none")
          }}
        </dd>
      </dl>
      <button type="button" :disabled="refreshing" @click="refresh">
        {{ t("refresh") }}
      </button>
    </div>
  </aside>
</template>

<style scoped lang="scss">
aside {
  max-width: var(--page-width);
  margin: auto;
  padding: var(--space-xs) var(--page-gutter) 0;
  overflow-wrap: anywhere;
}
button[aria-expanded] {
  display: flex;
  gap: var(--space-sm);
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
  max-width: 24rem;
  margin: var(--space-xs) 0 0 auto;
  padding: var(--space-md);
  border-radius: var(--radius-panel);
  border: var(--panel-border);
  background: var(--panel-background);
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
  grid-template-columns: 1fr 1fr;
  gap: var(--space-sm);
}
dt {
  color: var(--color-primary);
}
dd {
  margin: 0;
  text-align: right;
}
@media (min-width: 55rem) {
  .details {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: var(--space-md);
    max-width: none;
  }
  dl {
    grid-template-columns: 1fr 1.4fr 1fr 1fr;
    margin: 0;
  }
  dt {
    grid-row: 1;
  }
  dd {
    grid-row: 2;
    text-align: left;
  }
}
</style>
