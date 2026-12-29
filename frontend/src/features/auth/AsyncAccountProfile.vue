<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { ref, onMounted } from "vue";
import { useProfile } from "@/features/auth/composables/useProfile";
const heading = ref<HTMLHeadingElement>();
onMounted(() => heading.value?.focus());
const { profile, error, isLoading, retry } = useProfile();
const { t } = useI18n({
  useScope: "local",
  messages: {
    de: {
      title: "Kontoprofil",
      name: "Anzeigename",
      roles: "Rollen am Spieltisch",
      none: "Keine Rolle ausgewählt",
      player: "Spieler",
      dm: "Spielleitung",
      both: "Spieler und Spielleitung",
      loading: "Dein Profil wird geladen …",
      error: "Dein Profil lässt sich gerade nicht laden.",
      retry: "Erneut versuchen",
      back: "Zurück",
    },
    en: {
      title: "Account profile",
      name: "Display name",
      roles: "Roles at the table",
      none: "No role selected",
      player: "Player",
      dm: "Dungeon Master",
      both: "Player and Dungeon Master",
      loading: "Loading your profile…",
      error: "We couldn’t load your profile.",
      retry: "Try again",
      back: "Back",
    },
  },
});
defineEmits<{ back: [] }>();
</script>
<template>
  <main>
    <section>
      <h1 ref="heading" tabindex="-1">{{ t("title") }}</h1>
      <p v-if="isLoading" role="status">{{ t("loading") }}</p>
      <div v-else-if="error" role="alert">
        <p>{{ t("error") }}</p>
        <button type="button" @click="retry()">{{ t("retry") }}</button>
      </div>
      <dl v-else-if="profile">
        <dt>{{ t("name") }}</dt>
        <dd dir="auto">{{ profile.displayName }}</dd>
        <dt>{{ t("roles") }}</dt>
        <dd>
          {{
            t(
              profile.player
                ? profile.dungeonMaster
                  ? "both"
                  : "player"
                : profile.dungeonMaster
                  ? "dm"
                  : "none",
            )
          }}
        </dd>
      </dl>
      <button type="button" class="back" @click="$emit('back')">
        <svg
          aria-hidden="true"
          width="18"
          height="18"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          stroke-width="1.6"
        >
          <path d="M17 10H3m6-6-6 6 6 6" />
        </svg>
        {{ t("back") }}
      </button>
    </section>
  </main>
</template>
<style scoped lang="scss">
main {
  padding: clamp(2rem, 10dvh, 7rem) var(--page-gutter) var(--space-lg);
}
section {
  max-width: 28rem;
  margin: auto;
  overflow-wrap: anywhere;
  padding: clamp(1.25rem, 5vw, 2.5rem);
  border: var(--panel-border);
  background: var(--panel-background);
  border-radius: var(--radius-panel);
  box-shadow: var(--shadow-panel);
}
h1 {
  font: var(--font-title);
  margin: 0;
  letter-spacing: var(--tracking-title);
}
dl {
  margin: 0;
}
dt {
  font: var(--font-label);
  color: var(--color-primary);
  letter-spacing: var(--tracking-label);
  text-transform: uppercase;
  padding-top: var(--space-lg);
  border-top: var(--panel-border);
  margin-top: var(--space-lg);
}
dd {
  margin: var(--space-xs) 0 0;
  font: var(--font-message);
  white-space: pre-wrap;
}
p {
  font: 1rem/1.5 var(--font-ui);
}
[role="alert"] p {
  color: var(--color-error);
}
button {
  padding: var(--space-sm) var(--space-md);
  border: var(--panel-border);
}
.back {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  margin-top: var(--space-xl);
  background: var(--color-primary);
  color: var(--color-background);
  &:enabled:hover {
    background: color-mix(in srgb, var(--color-primary) 78%, var(--color-text));
  }
}
</style>
