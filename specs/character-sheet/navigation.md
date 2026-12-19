---
type: Specification
title: "SP11 · Navigation, Charakterkopf und Details"
description: "Die Spielerin kann den Charakterbogen auf einem schmalen Telefon und einem breiten Bildschirm nutzen. Ein direkter Verweis öffnet dieselben Details wie die Navigation in der App."
status: draft
scope: ["LA3, LA12 · Navigation, Charakterkopf und Details"]
tags: [character, F01]
generated:
  by: "OpenAI Codex (GPT-6)"
  at: "2026-12-18T14:57:46.2434735+01:00"
sources:
  - id: SRC-F01
    resource: "README.md"
    title: "F01 und zugehörige Quellen"
  - id: SRC-F01-TESTS
    resource: "testing.md"
    title: "Prüfplan für F01"
  - id: SRC-PLAN
    resource: "Planungsgespräch F01, Dezember 2026"
    title: "Bestätigte Entscheidungen Q01–Q108 und Q214"
---

# SP11 · Navigation, Charakterkopf und Details

Die Spielerin kann den Charakterbogen auf einem schmalen Telefon und einem breiten Bildschirm nutzen. Ein direkter Verweis öffnet dieselben Details wie die Navigation in der App.

[Gesamtumfang und Stories](README.md) · LA3, LA12 · F01-US11, F01-US12 · [Prüfplan CT15, CT20–CT23](testing.md)

## Verhalten über Ansichtsgrenzen hinweg

Die [übergeordnete Komponente](frontend.md) bleibt während der Navigation eingebunden und verwendet den [gemeinsamen Abruf](api.md). Beim direkten Öffnen einer Detail-URL lädt die App den Bogen einmal. Ein Wechsel etwa von der Gehbewegung zur Bonusquelle „Stiefel der Mondwacht“ benötigt keinen weiteren Abruf. Die Rückkehr führt zur vorigen Ansicht. Bedienelemente bleiben mit Tastatur, Touch und sichtbarem Fokus erreichbar. Die W03-Einstellungen für Sprache, Farbschema und reduzierte Bewegung gelten weiter.

## Q57 · Navigation im Charakterbogen

| ID | Ansicht | Inhalte |
|---|---|---|
| NAV1 | Übersicht | Identität, maximale TP, RK, Initiative, Gehbewegung, Attribute, Übungsbonus, passive Wahrnehmung |
| NAV2 | Fertigkeiten | Rettungswürfe, Fertigkeiten, Sprachen und weitere Übungsarten |
| NAV3 | Kampf | Angriffe, aktive Fähigkeiten und Ressourcen |
| NAV4 | Zauber | Zauberliste, Zauberplätze und Zauberdetails |
| NAV5 | Inventar | Ausrüstung, Behälter, Vermögen, Traglast und Einstimmung |
| NAV6 | Merkmale | Klassenmerkmale, Speziesmerkmale, Talente und passive Fähigkeiten |
| NAV7 | Profil | Persönliche Angaben einschließlich Gesinnung gemäß Q214, Persönlichkeit, Aussehen, Hintergrundgeschichte und Beziehungen |
| NAV8 | Notizen | Persönliche Notizen und Verknüpfungen |

Alle acht Ansichten gehören zum Charakterbogen. NAV1 bleibt der Einstieg und behält die visuelle Grundstruktur aus W03.

## Q58 · Mobile Navigation und offene Variantenwahl

Die vorläufige untere Leiste öffnet NAV1 Übersicht, NAV3 Kampf, NAV4 Zauber und NAV5 Inventar direkt. Über „Mehr“ sind NAV2 Fertigkeiten, NAV6 Merkmale, NAV7 Profil und NAV8 Notizen erreichbar. Die endgültige Auswahl und Belegung bleiben offen.

## Q59 · Desktop-Navigation

Auf dem Desktop sind alle acht Ansichten NAV1–NAV8 über eine seitliche Navigation erreichbar. Die Seitenleiste lässt sich auf eine schmale Symbolleiste reduzieren und wieder ausklappen. Q58 bleibt für die mobile Navigation offen.

## Q60 · Responsive Detailansichten

Auf dem Desktop erscheinen Details seitlich neben dem bisherigen Inhalt, mobil als Vollbildansicht.

- **DT1** Jede Detailansicht erhält eine eigene direkt verlinkbare URL.
- **DT2** Die Browsernavigation funktioniert auch zwischen Detailansichten.
- **DT3** Bei Rückkehr bleiben Filter, Suche und Scrollposition erhalten.
- **DT4** Verweise in einer Detailansicht können weitere Detailansichten öffnen.
- **DT5** Mobil führt eine sichtbare Zurück-Schaltfläche zur vorherigen Ansicht.

## Q61 · Charakterkopf

NAV1 behält den großen Charakterkopf mit Landschaftsbild, Porträt, Name, Stufe und maximalen TP. NAV2–NAV8 zeigen die kompakte Identität mit Porträt, Name und Gesamtstufe. Vorgesehene Platzierung auf dem Desktop in der Seitenleiste und mobil in der oberen Navigationsleiste.

Die Gesinnung aus B01 erscheint gemäß Q214 ausschließlich in den persönlichen Angaben von NAV7. Sowohl die Übersicht als auch die kompakten Charakterköpfe bleiben frei von dieser Angabe.

## Q62 · Berechnungsdetails

Berechnete Werte öffnen bei Aktivierung die responsive Detailansicht gemäß Q60.

- **BD1** Einheitliches Verhalten für alle berechneten Werte.
- **BD2** Einzelne Berechnungsschritte anzeigen.
- **BD3** Direkt zu den jeweiligen Quellen verlinken.
- **BD4** Situative und inaktive Boni mit ihrer Bedingung separat anzeigen.
- **BD5** Bedienung per Maus, Touch und Tastatur ermöglichen.
- **BD6** Interaktive Werte dezent visuell kennzeichnen.
- **BD7** Eigenständige, wiederverwendbare Komponenten für die Darstellung der Berechnungen vorsehen.
