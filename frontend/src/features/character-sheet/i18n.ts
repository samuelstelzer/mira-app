import { createI18n } from "vue-i18n";

export function createSheetI18n(language: string) {
  return createI18n({
    legacy: false,
    locale: /^en(?:-|$)/i.test(language) ? "en" : "de",
    fallbackLocale: "de",
    messages: {
      de: {
        title: "Mira · Spielansicht",
        parchment: "Pergament",
        portrait: "Porträt von {name}",
        journey: "{name} auf Reisen",
        level: "Stufe {level}",
        hitPoints: "Trefferpunkte",
        unknown: "Unbekannt",
        refreshing: "Spielstand wird aktualisiert …",
        stale:
          "Aktualisierung fehlgeschlagen. Du siehst den zuletzt geladenen Stand.",
        loading: "Spielstand wird geladen …",
        missing: "Figur nicht gefunden.",
        unavailable: "Spielstand konnte nicht geladen werden.",
        retry: "Erneut versuchen",
      },
      en: {
        title: "Mira · Play view",
        parchment: "Parchment",
        portrait: "Portrait of {name}",
        journey: "{name} on the road",
        level: "Level {level}",
        hitPoints: "Hit Points",
        unknown: "Unknown",
        refreshing: "Refreshing character …",
        stale: "Refresh failed. Showing the last loaded character.",
        loading: "Loading character …",
        missing: "Character not found.",
        unavailable: "Could not load the character.",
        retry: "Try again",
      },
    },
  });
}
