<script setup lang="ts">
import { ref, watch } from "vue";
import { useI18n } from "vue-i18n";

const props = defineProps<{
  available: boolean;
  offline: boolean;
  position?: number;
}>();
const emit = defineEmits<{ open: [position: number]; close: [] }>();
const { t } = useI18n({
  useScope: "local",
  messages: {
    de: { profile: "Kontoprofil" },
    en: { profile: "Account profile" },
  },
});
const trigger = ref<HTMLButtonElement>();
function open() {
  emit("open", scrollY);
}
watch(
  () => props.position,
  (current, previous) => {
    if (current === undefined && previous !== undefined && trigger.value) {
      trigger.value.focus({ preventScroll: true });
      scrollTo(0, previous);
    }
  },
  { flush: "post" },
);
</script>
<template>
  <div :hidden="position !== undefined">
    <slot />
    <div v-if="available" class="entry">
      <button ref="trigger" type="button" :disabled="offline" @click="open">
        <svg
          aria-hidden="true"
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.6"
        >
          <circle cx="12" cy="7" r="4" />
          <path d="M4 21a8 7 0 0 1 16 0Z" />
        </svg>
        {{ t("profile") }}
      </button>
    </div>
  </div>
  <slot
    v-if="position !== undefined"
    name="profile"
    :back="() => emit('close')"
  />
</template>
<style scoped lang="scss">
.entry {
  display: flex;
  justify-content: center;
  padding: 0 var(--page-gutter) var(--space-md);
}
button {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  padding: var(--space-sm) var(--space-lg);
  border: var(--panel-border);
  background: var(--panel-background);
}
</style>
