<script setup lang="ts">
import { useI18n } from "vue-i18n";
import RefreshValue from "@/shared/RefreshValue.vue";
defineProps<{ name: string; level: number; portraitUrl?: string }>();
const { t } = useI18n();
</script>
<template>
  <div>
    <img v-if="portraitUrl" :src="portraitUrl" alt="" width="42" height="42" />
    <span
      ><RefreshValue :value="name" /><small
        ><RefreshValue :value="level">{{
          t("level", { level })
        }}</RefreshValue></small
      ></span
    >
  </div>
</template>
<style scoped lang="scss">
div {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  overflow-wrap: anywhere;
  font-size: 1.15rem;
}
img {
  border-radius: 50%;
  object-fit: cover;
  object-position: center 35%;
  border: var(--panel-border);
}
small {
  display: block;
  font: var(--font-label);
  color: var(--color-primary);
}
</style>
