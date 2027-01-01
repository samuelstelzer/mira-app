<script setup lang="ts">
import { useI18n } from "vue-i18n";
import type {
  OriginDraft,
  OriginGuidance,
  OriginOption,
} from "./correctionViewModel";
const props = defineProps<{
  choice: OriginDraft;
  options: readonly OriginOption[];
  advice?: OriginGuidance;
  disabled?: boolean;
  summary?: boolean;
}>();
const emit = defineEmits<{ edit: [choice: OriginDraft] }>();
const { t, locale } = useI18n({
  useScope: "local",
  messages: {
    de: {
      title: "Herkunft",
      rules: "Erschaffungsregeln",
      species: "Spezies",
      background: "Hintergrund",
      feat: "Herkunftstalent",
      pending: "Noch offen",
      darkvision: "Dunkelsicht",
      ignore: "Der Speziesbonus von 2014 entfällt.",
      supplement:
        "Älterer Hintergrund ohne eigene Erhöhung oder Talent. Wähle die Ergänzungen einmal.",
      bonus: "Erhöhung bis {limit}",
      or: "oder",
      open: "Die Erhöhung ist noch offen.",
      missing: "Diese Fassung fehlt im persönlichen Regelkontext.",
      backgroundEdition:
        "Erschaffung 2014 erlaubt keinen Hintergrund von 2024. Wähle einen älteren Hintergrund.",
      speciesEdition: "Erschaffung 2014 erlaubt keine Spezies von 2024.",
      distribution:
        "Prüfe die Verteilung. Jeder Bonus braucht ein anderes Attribut.",
      charisma:
        "Der Halbelf erhält +2 auf Charisma und zweimal +1 auf andere Attribute.",
      ability: "Dieses Attribut ist für den Bonus nicht zulässig.",
      limit:
        "Die Erhöhung überschreitet 20 vor Ausrüstung. Verringere den Bonus.",
      unverified: "Ohne Grundwert bleibt die Obergrenze ungeprüft.",
      invalidFeat: "Dieses Talent ist hier nicht verfügbar.",
      change:
        "Eine andere Erschaffungsregel oder Quelle öffnet die zugehörigen Entscheidungen erneut.",
    },
    en: {
      title: "Origin",
      rules: "Creation rules",
      species: "Species",
      background: "Background",
      feat: "Origin feat",
      pending: "Still open",
      darkvision: "Darkvision",
      ignore: "Ignore the 2014 species increase.",
      supplement:
        "Older background without an increase or feat. Choose each supplement once.",
      bonus: "Increase up to {limit}",
      or: "or",
      open: "The increase is still open.",
      missing: "This version is missing from the personal rule context.",
      backgroundEdition:
        "2014 creation excludes 2024 backgrounds. Choose an older background.",
      speciesEdition: "2014 creation excludes 2024 species.",
      distribution:
        "Check the distribution. Apply each bonus to a different ability.",
      charisma: "Half-elf grants +2 to Charisma and +1 to two other abilities.",
      ability: "That ability cannot receive this bonus.",
      limit: "The increase exceeds 20 before equipment. Reduce the bonus.",
      unverified: "Without the base score the limit remains unverified.",
      invalidFeat: "This feat is unavailable here.",
      change: "Changing the creation rules or source reopens its choices.",
    },
  },
});
const names: Record<string, [string, string]> = {
  "core:species:half-elf:2014": ["Halbelf", "Half-elf"],
  "core:species:swiftling:2024": ["Flinkling", "Swiftling"],
  "core:background:guide:2024": ["Wegfinderin", "Guide"],
  "origin:background:scout:2014": ["Kundschafterin", "Scout"],
  "origin:feat:watchful:2024": ["Wachsam", "Watchful"],
};
function name(id: string) {
  return (
    (names[id]?.[locale.value.startsWith("de") ? 0 : 1] ?? id) +
    " · " +
    (props.options.find((row) => row.id === id)?.edition ?? "–")
  );
}
function select(
  field: "creationRules" | "speciesId" | "backgroundId" | "featId",
  event: Event,
) {
  if (!(event.target instanceof HTMLSelectElement)) return;
  const value = event.target.value;
  const next = { ...props.choice };
  if (field === "featId") next.featId = value || undefined;
  else {
    if (field === "creationRules") {
      if (value !== "" && value !== "2014" && value !== "2024") return;
      next.creationRules = value;
    } else next[field] = value;
    if (
      field === "creationRules" ||
      (field === "backgroundId"
        ? next.creationRules === "2024"
        : next.creationRules === "2014")
    )
      next.increases = {};
    if (field !== "speciesId") next.featId = undefined;
  }
  emit("edit", next);
}
function bonus(key: keyof OriginDraft["increases"], event: Event) {
  if (!(event.target instanceof HTMLSelectElement)) return;
  const increases = { ...props.choice.increases };
  if (event.target.value) increases[key] = Number(event.target.value);
  else delete increases[key];
  emit("edit", { ...props.choice, increases });
}
</script>
<template>
  <p v-if="summary" class="summary">
    {{ t("rules") }} {{ choice.creationRules }} · {{ name(choice.speciesId) }}
    <template v-if="advice?.darkvision">({{ t("darkvision") }})</template> ·
    {{ name(choice.backgroundId) }}
    <template v-if="advice?.offerFeat">
      · {{ t("feat") }}
      {{ choice.featId ? name(choice.featId) : t("pending") }}</template
    >
    <template v-if="advice?.issue"> · {{ t(advice.issue) }}</template>
  </p>
  <fieldset v-else :disabled="disabled">
    <legend>{{ t("title") }}</legend>
    <label
      >{{ t("rules")
      }}<select
        :value="choice.creationRules"
        @change="select('creationRules', $event)"
      >
        <option value="">{{ t("pending") }}</option>
        <option>2014</option>
        <option>2024</option>
      </select></label
    >
    <label
      >{{ t("species")
      }}<select :value="choice.speciesId" @change="select('speciesId', $event)">
        <option value="">{{ t("pending") }}</option>
        <option
          v-for="{ id } in options.filter((row) => row.type === 'species')"
          :key="id"
          :value="id"
        >
          {{ name(id) }}
        </option>
      </select></label
    >
    <p v-if="advice?.darkvision">
      {{ t("darkvision") }} ·
      <template v-if="choice.creationRules === '2024'">{{
        t("ignore")
      }}</template><template v-else>{{ t("charisma") }}</template>
    </p>
    <label
      >{{ t("background")
      }}<select
        :value="choice.backgroundId"
        @change="select('backgroundId', $event)"
      >
        <option value="">{{ t("pending") }}</option>
        <option
          v-for="{ id } in options.filter((row) => row.type === 'background')"
          :key="id"
          :value="id"
        >
          {{ name(id) }}
        </option>
      </select></label
    >
    <small>{{ t("change") }}</small>
    <p role="status" v-if="advice?.issue">
      {{ t(advice.issue === "feat" ? "invalidFeat" : advice.issue) }}
    </p>
    <template
      v-if="
        advice &&
        choice.speciesId &&
        choice.backgroundId &&
        !['speciesEdition', 'backgroundEdition', 'missing'].includes(
          advice.issue ?? '',
        )
      "
    >
      <template v-if="advice.offerFeat">
        <p>{{ t("supplement") }}</p>
        <label
          >{{ t("feat")
          }}<select
            :value="choice.featId ?? ''"
            @change="select('featId', $event)"
          >
            <option value="">{{ t("pending") }}</option>
            <option
              v-for="{ id } in options.filter((row) => row.type === 'feat')"
              :key="id"
              :value="id"
            >
              {{ name(id) }}
            </option>
          </select></label
        >
      </template>
      <p>
        {{ t("bonus", { limit: advice.rule.maximum }) }} ·
        {{
          advice.rule.allowedDistributions
            .map((values) => values.map((n) => "+" + n).join(" / "))
            .join(" " + t("or") + " ")
        }}
      </p>
      <div class="bonuses">
        <label v-for="key in advice.rule.abilities" :key="key"
          >{{ t("ability." + key + ".label")
          }}<select
            :value="choice.increases[key] ?? ''"
            @change="bonus(key, $event)"
          >
            <option value="">–</option>
            <option value="1">+1</option>
            <option value="2">+2</option>
          </select></label
        >
      </div>
    </template>
  </fieldset>
</template>
<style scoped lang="scss">
fieldset {
  border: 0;
  min-width: 0;
  margin: var(--space-md) 0;
  padding: 0;
}
legend {
  font: var(--font-message);
  color: var(--color-primary);
}
label {
  display: block;
  font: var(--font-control);
  margin-block: var(--space-sm);
}
select {
  display: block;
  min-height: 44px;
  width: 100%;
  margin-top: var(--space-xs);
  padding: var(--space-xs);
  background: var(--panel-background);
  color: inherit;
  border: var(--panel-border);
  border-radius: var(--space-xs);
}
p,
small {
  font: var(--font-small);
}
.bonuses {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-xs);
}
[role="status"] {
  color: var(--color-primary);
}
.summary {
  margin: var(--space-sm) auto;
  max-width: 38rem;
}
@media (min-width: 34rem) {
  .bonuses {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
</style>
