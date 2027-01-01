<script setup lang="ts">
import { useI18n } from "vue-i18n";
import type { PathChoice, PathView } from "./levelViewModel";
const props = defineProps<{
  path: PathView;
  prior?: PathView;
  sources?: string[];
  edit?: boolean;
  hiddenPreview?: boolean;
}>();
const emit = defineEmits<{ change: [choice: PathChoice] }>();
const { t } = useI18n({
  useScope: "local",
  messages: {
    de: {
      title: "Waldläufer 3",
      specialization: "Unterklasse",
      open: "Offen",
      warden: "Wache",
      mirror: "Spiegel",
      scout: "Kundschafter",
      classTechnique: "Klassentechnik",
      trail: "Spur lesen",
      watch: "Ausschau",
      technique: "Reaktionswahl",
      ward: "Schutz",
      reflect: "Umlenken",
      reaction: "Abfangen",
      effectWard: "Schutz für einen Verbündeten",
      effectReflect: "Angriff umlenken",
      lost: "Entfällt",
      kept: "Sylvan bleibt über {source}.",
      pending: "Reaktionswahl offen. Abfangen ist noch nicht verfügbar.",
      explore: "Gelände erkunden",
      preview: "Vorschau",
      language: "Sprache",
    },
    en: {
      title: "Ranger 3",
      specialization: "Subclass",
      open: "Open",
      warden: "Warden",
      mirror: "Mirror",
      scout: "Scout",
      classTechnique: "Class technique",
      trail: "Read tracks",
      watch: "Lookout",
      technique: "Reaction choice",
      ward: "Protection",
      reflect: "Redirect",
      reaction: "Intercept",
      effectWard: "Protect an ally",
      effectReflect: "Redirect an attack",
      lost: "Lost",
      kept: "Sylvan remains from {source}.",
      pending: "Reaction choice open. Intercept is not available yet.",
      explore: "Explore terrain",
      preview: "Preview",
      language: "Language",
    },
  },
});
function select(
  key: "subclass" | "classTechnique" | "technique",
  event: Event,
) {
  if (!(event.target instanceof HTMLSelectElement)) return;
  const { levelId, subclass, technique, classTechnique } = props.path;
  const choice = { levelId, subclass, technique, classTechnique };
  if (key === "subclass") choice.technique = undefined;
  choice[key] = event.target.value || undefined;
  emit("change", choice);
}
</script>
<template>
  <section class="path">
    <h3>
      {{ t("title") }} · {{ path.subclass ? t(path.subclass) : t("open") }}
    </h3>
    <template v-if="edit">
      <label
        >{{ t("classTechnique")
        }}<select
          :value="path.classTechnique ?? ''"
          @change="select('classTechnique', $event)"
        >
          <option value="">{{ t("open") }}</option>
          <option v-for="name in ['trail', 'watch']" :key="name" :value="name">
            {{ t(name) }}
          </option>
        </select></label
      >
      <label
        >{{ t("specialization")
        }}<select
          :value="path.subclass ?? ''"
          @change="select('subclass', $event)"
        >
          <option value="">{{ t("open") }}</option>
          <option
            v-for="name in ['warden', 'scout', 'mirror']"
            :key="name"
            :value="name"
          >
            {{ t(name) }}
          </option>
        </select></label
      >
      <label v-if="path.required"
        >{{ t("technique")
        }}<select
          :value="path.technique ?? ''"
          @change="select('technique', $event)"
        >
          <option value="">{{ t("open") }}</option>
          <option :value="path.required">{{ t(path.required) }}</option>
        </select></label
      >
    </template>
    <template v-if="!hiddenPreview">
      <p
        v-if="
          prior?.reaction && prior.reaction !== path.reaction && prior.subclass
        "
        role="status"
      >
        {{ t("lost") }} · {{ t(prior.subclass) }} · {{ t("reaction") }} ·
        {{ t(prior.reaction) }}
      </p>
      <p v-if="prior?.language && !path.language">
        {{ t("lost") }} · {{ t("warden") }} · {{ prior.language }}.
        <span v-if="sources?.length">{{
          t("kept", { source: sources.join(", ") })
        }}</span>
      </p>
      <p v-if="prior?.passive && !path.passive">
        {{ t("lost") }} · {{ t("scout") }} · {{ t(prior.passive) }}
      </p>
      <p v-if="path.classTechnique">
        {{ t("classTechnique") }} · {{ t(path.classTechnique) }}
      </p>
      <p v-if="path.pending">{{ t("pending") }}</p>
      <p v-if="path.language">
        {{ t("language") }} · {{ path.language }} · {{ t("warden") }}
      </p>
      <p v-if="path.passive">
        {{ edit ? t("preview") + " · " : "" }}{{ t(path.passive) }}
      </p>
      <details v-if="path.reaction">
        <summary>
          {{ edit ? t("preview") + " · " : "" }}{{ t("reaction") }} ·
          {{ t(path.reaction) }}
        </summary>
        {{ t(path.reaction === "ward" ? "effectWard" : "effectReflect") }}
      </details>
    </template>
  </section>
</template>
<style scoped>
.path {
  grid-column: 1/-1;
  min-width: 0;
  margin: var(--space-sm) 0;
  font: var(--font-control);
  overflow-wrap: anywhere;
}
h3 {
  font: var(--font-message);
  color: var(--color-primary);
}
label {
  display: inline-block;
  max-width: 100%;
  margin: var(--space-xs);
}
select {
  display: block;
  box-sizing: border-box;
  max-width: 100%;
  min-height: var(--control-height);
  border: var(--panel-border);
  border-radius: var(--radius-control);
  padding: var(--space-xs);
  background: var(--color-background);
  color: inherit;
  font: inherit;
}
summary {
  cursor: pointer;
  min-height: var(--control-height);
  color: var(--color-primary);
}
[role="status"] {
  color: var(--color-error);
}
</style>
