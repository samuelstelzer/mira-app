---
type: Specification
title: "SP09 · Persönlichkeit, Biografie und Beziehungen"
description: "Die Spielerin kann nachlesen, was Mira motiviert, wie sie aussieht und wen sie kennt. Leere optionale Angaben nehmen keinen Platz ein."
status: draft
scope: ["LA10 · Persönlichkeit, Biografie und Beziehungen"]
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
    title: "Bestätigte Entscheidungen Q01–Q108, Q147–Q150 und Q214–Q215"
---

# SP09 · Persönlichkeit, Biografie und Beziehungen

Die Spielerin kann nachlesen, was Mira motiviert, wie sie aussieht und wen sie kennt. Leere optionale Angaben nehmen keinen Platz ein.

[Gesamtumfang und Stories](README.md) · LA10 · F01-US09 · [Prüfplan CT12, CT14](testing.md)

## Profil und Verknüpfungen

NAV7 verwendet die Identität aus [B01](character-basics.md) und verbindet sie mit den erzählerischen Angaben. Eine Beziehung ist über ihre stabile ID als [Verweisziel](notes.md) erreichbar. Änderungen an Sprache oder Darstellung verändern persönliche Texte nicht.

## Q53 · B12 – Persönlichkeit

| ID | Kategorie | Beispiel für Mira |
|---|---|---|
| PE1 | Wesenszüge | Ich merke mir Wege als Melodien. Wenn ich unsicher werde, summe ich. |
| PE2 | Ideale | Jeder Mensch verdient einen sicheren Heimweg. |
| PE3 | Bindungen | Ich habe Oda versprochen, die alte Fährglocke zurückzubringen. |
| PE4 | Schwächen | Ich vertraue einer alten Karte schneller als einem lebenden Zeugen. |

- **PE5** Beliebig viele Einträge pro Kategorie.
- **PE6** Jeder Eintrag ist ein eigenständiger Freitext.
- **PE7** Individuelle Reihenfolge innerhalb einer Kategorie.
- **PE8** Leere Kategorien ausblenden.
- **PE9** Persönliche Freitexte bleiben beim Sprachwechsel unverändert.

## Q54 · B13 – Charakterprofil

| ID | Bereich | Angaben |
|---|---|---|
| PR1 | Bilder | Optionales Porträt (PR1a) und Ganzkörperillustration (PR1b) gemäß Q215 |
| PR2 | Persönliche Angaben | Alter, Geschlecht, Pronomen und optionale Gesinnung gemäß Q214 |
| PR3 | Körperliche Angaben | Körpergröße in Zentimetern, Körpergewicht in Kilogramm und Größenkategorie gemäß Q147–Q148 |
| PR4 | Aussehen | Augenfarbe, Haarfarbe, Hautfarbe und optionale Beschreibung des Erscheinungsbilds gemäß Q149 |
| PR5 | Besonderheiten | Narben, Tätowierungen, auffällige Merkmale |
| PR6 | Herkunft | Geburtsort, Heimat, Wohnort |
| PR7 | Religion | Glaube, Gottheiten |
| PR8 | Hintergrundgeschichte | Ausführliche Biografie |
| PR9 | Motivation | Ziele, Wünsche, Ängste |
| PR10 | Beziehungen | Familie, Freunde, Verbündete, Rivalen, Feinde |
| PR11 | Organisationen | Zugehörigkeiten, Ränge, Funktionen |
| PR12 | Titel | Beinamen, Ehrentitel, Auszeichnungen |

Erzählerische Angaben sind optional. Nicht ausgefüllte Bereiche ausblenden. Bereits vorhandene Werte aus B01 wiederverwenden.

PR3 zeigt die [Größenkategorie gemäß Q147](character-basics.md) auch bei fehlenden persönlichen Körpermaßen. Das Profil speichert keine zweite Größenkategorie.

**Hintergrundgeschichte**

Die persönliche Biografie der Figur (B13, PR8) ist unabhängig vom regeltechnischen Hintergrund (B01). Mira ist regeltechnisch Wegfinderin und erzählt ihre Geschichte als Fährfrau aus Mondhafen.

## Q214 · Gesinnung ausschließlich im Profil

NAV7 zeigt die Gesinnung unter den persönlichen Angaben (PR2d) aus dem gemeinsamen Feld `alignment` gemäß Q213. Bei fehlender Angabe (AL1) entfällt die ganze Zeile einschließlich Beschriftung. Die Werte „Neutral“ (AL2) und „Gesinnungslos“ (AL3) bleiben sichtbar und werden in der gewählten Sprache angezeigt. Die übrigen Angaben unter PR2 sind davon unabhängig. Das Profil speichert keine Kopie.

## Q148 · RV13 – Persönliche Körpermaße

Das Profil speichert die Körpergröße in Zentimetern (`heightCm`) und das Körpergewicht in Kilogramm (`weightKg`). Beide Zahlenwerte sind unabhängig voneinander optional. Beim Sprachwechsel bleiben die Maße in cm und kg. Fehlende Angaben werden ausgeblendet.

Die Größenkategorie stammt aus Q147. Für die Traglast nach TL1 zählen Stärke und Größenkategorie. Das Körpergewicht fließt nicht in die mitgeführte Last ein. Q27 gilt weiterhin für Inventargewichte in Pfund.

## Q149 · RV13 – Beschreibung des Aussehens

Das Profil bündelt die persönlichen Körpermaße aus Q148, die Farbangaben (`eyeColor`, `hairColor`, `skinColor`) und die Besonderheiten (`distinguishingFeatures`) unter `appearance`. Der optionale Freitext `appearance.description` ergänzt diese Angaben, etwa um Haltung, Kleidung und Gesamteindruck. Jedes Feld kann für sich stehen. Persönliche Texte bleiben beim Sprachwechsel unverändert. Die Größenkategorie stammt weiterhin aus Q147.

## Q150 · RV13 – Körpermaße und Größenkategorie

Typische Maße (HG8) können im Beschreibungstext der Spezies stehen. F01 verwendet dafür keine strukturierten Grenzwerte. Die Größenkategorie (HG7) beschränkt die individuellen Körpermaße (HG9) weder bei der Prüfung noch bei der Anzeige. Umgekehrt verändern `heightCm` und `weightKg` weder die Größenkategorie noch die Traglast.

## Q55 · B13 – Beziehungen und Organisationen

Jede Beziehung (PR10) und jede Organisationszugehörigkeit (PR11) wird als eigener strukturierter Eintrag der Figur geführt. Die Einträge setzen keine zentrale Kampagnenverwaltung voraus. Eine spätere Verknüpfung bleibt möglich.

Oda ist ein synthetisches Beispiel für eine Beziehung.

| ID | Eigenschaft | Wert |
|---|---|---|
| BE1 | Name | Oda Kupfergrund |
| BE2 | Beziehung | Verbündete |
| BE3 | Beschreibung | Zwergische Bardin |
| BE4 | Aufenthaltsort | Mondhafen |
| BE5 | Persönliche Notiz | Ich habe ihr versprochen, die Fährglocke zurückzubringen. |
| BE6 | Bild | Optionales Porträt der Beziehung gemäß Q215 |
