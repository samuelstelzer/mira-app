import { createI18n } from "vue-i18n";

export function createSheetI18n(language: string) {
  return createI18n({
    legacy: false,
    locale: /^en(?:-|$)/i.test(language) ? "en" : "de",
    fallbackLocale: "de",
    messages: {
      de: {
        title: "Mira · Spielansicht",
        darkMode: "Dunkelmodus",
        portrait: "Porträt von {name}",
        journey: "{name} auf Reisen",
        level: "Stufe {level}",
        hitPoints: "Trefferpunkte",
        unknown: "Unbekannt",
        bloodied: "Bloodied",
        loading: "Spielstand wird geladen …",
        missing: "Figur nicht gefunden.",
        unavailable: "Spielstand konnte nicht geladen werden.",
        retry: "Erneut versuchen",
      },
      en: {
        title: "Mira · Play view",
        darkMode: "Dark mode",
        portrait: "Portrait of {name}",
        journey: "{name} on the road",
        level: "Level {level}",
        hitPoints: "Hit Points",
        unknown: "Unknown",
        bloodied: "Bloodied",
        loading: "Loading character …",
        missing: "Character not found.",
        unavailable: "Could not load the character.",
        retry: "Try again",
      },
    },
  });
}
