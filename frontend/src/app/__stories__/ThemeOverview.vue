<script setup lang="ts">
import { useI18n } from "vue-i18n";

const { locale, t } = useI18n();
const colors = [
  "background",
  "surface",
  "glow",
  "border",
  "shade",
  "text",
  "primary",
  "accent",
  "success",
  "warning",
  "error",
];
const spaces = ["xs", "sm", "md", "lg", "xl"];
</script>

<template>
  <main>
    <header>
      <p class="label">{{ locale === "de" ? "Gestaltung" : "Design" }}</p>
      <h1>Mondwacht</h1>
    </header>

    <section>
      <h2>{{ locale === "de" ? "Farben" : "Colors" }}</h2>
      <ul class="palette">
        <li
          v-for="name in colors"
          :key="name"
          :style="{ '--sample': 'var(--color-' + name + ')' }"
        >
          --color-{{ name }}
        </li>
      </ul>
    </section>

    <section>
      <h2>{{ locale === "de" ? "Typografie" : "Typography" }}</h2>
      <p class="label">{{ t("level", { level: 5 }) }}</p>
      <p class="title">Mira Thalwind</p>
      <p class="value">42</p>
      <p class="message">
        {{ locale === "de" ? "Auf Reisen" : "On the road" }}
      </p>
      <p class="control">{{ t("maxHP") }}</p>
      <p class="small">
        {{ locale === "de" ? "1 bis 64 Zeichen" : "1 to 64 characters" }}
      </p>
    </section>

    <section class="reading">
      <h2>{{ locale === "de" ? "Nachschlagewerk" : "Reference" }}</h2>
      <p class="entry">{{ locale === "de" ? "Abendnebel" : "Mist Veil" }}</p>
      <p v-if="locale === 'de'">
        Der Nebel bleibt bis zum <strong>nächsten Morgen</strong> über dem Tal.
      </p>
      <p v-else>
        Mist hangs over the valley until <strong>the next morning</strong>.
      </p>
    </section>

    <section>
      <h2>{{ locale === "de" ? "Abstände" : "Spacing" }}</h2>
      <ul class="spacing">
        <li
          v-for="size in spaces"
          :key="size"
          :style="{ '--sample': 'var(--space-' + size + ')' }"
        >
          --space-{{ size }}
        </li>
      </ul>
    </section>

    <section>
      <h2>Status</h2>
      <p class="success">{{ locale === "de" ? "Gespeichert" : "Saved" }}</p>
      <p class="warning">
        {{ locale === "de" ? "Verbindung unterbrochen" : "Connection lost" }}
      </p>
      <p class="error">{{ t("unavailable") }}</p>
    </section>
  </main>
</template>

<style scoped lang="scss">
main {
  max-width: var(--page-width);
  margin: auto;
  padding: var(--page-gutter);
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 22rem), 1fr));
  gap: var(--space-lg);
}

header,
section:first-of-type {
  grid-column: 1 / -1;
}

section {
  padding: var(--space-lg);
  border: var(--panel-border);
  border-radius: var(--radius-panel);
  background: var(--panel-background);
  box-shadow: var(--shadow-panel);
}

h1,
h2,
p,
ul {
  margin: 0;
}

h1,
.title {
  font: var(--font-title);
  letter-spacing: var(--tracking-title);
  overflow-wrap: anywhere;
}

h2 {
  margin-bottom: var(--space-md);
  font: var(--font-message);
}

.label {
  color: var(--color-primary);
  font: var(--font-label);
  letter-spacing: var(--tracking-label);
  text-transform: uppercase;
}

.value {
  font: var(--font-value);
  color: var(--color-accent);
  margin-block: var(--space-sm);
}

.message {
  font: var(--font-message);
}
.reading {
  font: var(--font-reading);
  overflow-wrap: anywhere;
  h2 {
    font: var(--font-reading-title);
    letter-spacing: var(--tracking-title);
  }
  .entry {
    font: var(--font-entry);
    margin-bottom: var(--space-xs);
  }
  strong {
    font-weight: var(--reading-emphasis);
  }
}
.small {
  font: var(--font-small);
}
.control {
  font: var(--font-control);
}

.success,
.warning,
.error {
  font: var(--font-control);
  margin-top: var(--space-sm);
  border: 1px solid currentColor;
  padding: var(--space-sm);
  border-radius: var(--radius-control);
}
.success {
  color: var(--color-success);
}
.warning {
  color: var(--color-warning);
}
.error {
  color: var(--color-error);
}

ul {
  display: grid;
  gap: var(--space-md);
  padding: 0;
  list-style: none;
  font: 0.8rem monospace;
}

li {
  display: grid;
  align-items: center;
  gap: var(--space-xs);

  &::before {
    content: "";
    border-radius: var(--radius-control);
  }
}

.palette {
  grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr));

  li::before {
    height: var(--space-xl);
    background: var(--sample);
    border: var(--panel-border);
  }
}

.spacing li {
  grid-template-columns: 12ch 1fr;

  &::before {
    grid-area: 1 / 2;
    background: var(--color-accent);
    width: var(--sample);
    height: var(--space-sm);
  }
}
</style>
