---
type: Specification
title: "SP06 · Inventar, Ausrüstung und Vermögen"
description: "Die Spielerin erkennt, was Mira besitzt, mitführt, angelegt oder eingestimmt hat und welche Auswirkungen sich daraus ergeben."
status: draft
scope: ["LA1, LA6, LA7 · Inventar, Ausrüstung und Vermögen"]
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
    title: "Bestätigte Entscheidungen Q01–Q108, Q144, Q147, Q186–Q187, Q189–Q190, Q209 und Q219–Q221"
---

# SP06 · Inventar, Ausrüstung und Vermögen

Die Spielerin erkennt, was Mira besitzt, mitführt, angelegt oder eingestimmt hat und welche Auswirkungen sich daraus ergeben.

[Gesamtumfang und Stories](README.md) · LA1, LA6, LA7 · F01-US05, F01-US06 · [Prüfplan CT07, CT08, CT21](testing.md)

## Vom Gegenstand zur Wirkung

Die [Definition](../persistence/README.md) liefert Eigenschaften und Effektgruppen. Das konkrete Exemplar liefert den Zustand. Die [Mechaniken](../rules/effects.md) prüfen die Gruppen unabhängig und weisen die Quelle jedes Beitrags aus.

| ID | Schild des Mondes im Prüffall B2 | Aktive Wirkungen des Schilds | Belegte Plätze durch den Schild |
|---|---|---|---:|
| IS1 | Abgelegt, nicht eingestimmt | Keine | 0 |
| IS2 | Angelegt, nicht eingestimmt | +2 RK | 0 |
| IS3 | Im mitgeführten Rucksack, abgelegt und eingestimmt | Moonbeam | 1 |
| IS4 | Angelegt und eingestimmt | +2 RK, +1 Intelligenz und Moonbeam | 1 |
| IS5 | Im Familienanwesen gelagert, abgelegt und eingestimmt | Keine | 1 |

Andere Quellen von Moonbeam behalten ihre eigene Verfügbarkeit. Diese Kombination prüft die Datenstruktur. Der Schild gehört nicht zu Miras Standardausrüstung.

## Q25 · B09 – Stapelbare und individuelle Gegenstände

Für Besitz, Vermögen und Traglast zählen die aktuellen Inventareinträge. Die Startausrüstung aus [Q144](character-basics.md) beschreibt eine einmalige Zuteilung bei der Erschaffung. Eine Neuberechnung darf weder verkaufte Gegenstände noch ausgegebene Münzen wieder hinzufügen.

**Stapel**

Ein Stapel fasst mehrere gleichartige Exemplare in einem Inventareintrag mit gemeinsamer Mengenangabe zusammen.

Die Gegenstandsdefinition legt die Stapelbarkeit fest.

- **ST1** Stapelbare Gegenstände besitzen eine gemeinsame Mengenangabe.
- **ST2** Individuelle Gegenstände erhalten je Exemplar einen eigenen Inventareintrag mit Menge 1.
- **ST3** Ausrüstungszustand, Einstimmung und individuelle Eigenschaften gehören zum konkreten Inventareintrag.
- **ST4** Mehrere Inventareinträge dürfen dieselbe Gegenstandsdefinition verwenden.

Im Prüffall bilden IV1 (20 Pfeile), IV2 (3 Heiltränke) und IV3 (5 Tagesrationen) jeweils einen Stapel. IV4 und IV5 sind zwei unabhängig ausrüstbare Langschwerter derselben Definition. IV6 steht für die Stiefel der Mondwacht als individuellen Eintrag.

## Q219 · Eigenname eines Inventareintrags

**Eigenname (`customName`)**

Ein Inventareintrag kann einen eigenen, sprachunabhängigen Namen tragen. Das Inventar zeigt dann den Eigennamen und in Klammern die übersetzte Bezeichnung der Definition. Ohne Eigennamen erscheint allein die übersetzte Bezeichnung.

IV4 heißt im deutschen Inventar „Mondsplitter (Langschwert)“ und im englischen „Mondsplitter (Longsword)“. IV5 verwendet dieselbe Definition und erscheint als „Langschwert“ oder „Longsword“. Die UUID des Inventareintrags bleibt maßgeblich, auch wenn beide Exemplare denselben Namen tragen.

Bei einem verfügbaren Verweisziel hat die individuelle Linkbeschriftung Vorrang. Sonst verwendet der Verweis den Eigennamen, falls vorhanden, und andernfalls die übersetzte Bezeichnung der Definition. Bei einem entfallenen Ziel gilt VT4 gemäß Q218.

Der Eigenname gehört allein zum Inventareintrag. Er lässt die Definition und die berechneten Werte unverändert. F01 liest vorhandene Eigennamen.

## Q26 · B09 – Verschachtelte Behälter

**Behälter**

Ein Behälter ist ein individueller Inventareintrag, der weitere Inventareinträge aufnehmen kann.

- **BH1** Behälter können Gegenstände und weitere Behälter enthalten.
- **BH2** Gegenstände können direkt am Charakter getragen werden.
- **BH3** Extern gelagerte Gegenstände einschließlich ihrer Inhalte zählen nicht zur persönlichen Traglast.
- **BH4** Das Gesamtgewicht eines Behälters ergibt sich automatisch aus seinem Eigengewicht und dem Gewicht seines gesamten Inhalts. Jeden Eintrag genau einmal zählen.
- **BH5** Besondere magische Behälterregeln und Kapazitätsprüfungen folgen später.

Im Prüffall liegen Edelsteine in einem Beutel im Rucksack.

## Q220 · Benannte externe Lagerorte

**Lagerort (`StorageLocation`)**

Ein Lagerort ist ein benannter externer Aufbewahrungsort einer Figur mit eigener stabiler ID. Er kann mehrere Inventareinträge aufnehmen. Eine Truhe ist selbst ein Inventareintrag gemäß BH1 und kann an einem Lagerort stehen.

| ID | Beispiel | Zuordnung | Gewicht zählt zur persönlichen Traglast |
|---|---|---|---|
| LO1 | Mitgeführt | Bei der Figur | Ja |
| LO2 | Zimmer im Gasthaus | Externer Lagerort | Nein |
| LO3 | Familienanwesen | Externer Lagerort | Nein |
| LO4 | Reisewagen | Externer Lagerort | Nein |

Der äußerste Behälter bestimmt, ob Mira seinen gesamten Inhalt mitführt oder an welchem Ort er lagert. Im Beispiel aus Q29 liegen die 100 GM in einem Beutel in einer Truhe am Familienanwesen (LO3). Zusammen mit 20 mitgeführten GM besitzt Mira 120 GM. Nur die 20 mitgeführten Münzen tragen 0,4 Pfund zum mitgeführten Gewicht bei.

F01 zeigt die persönlichen Lagerorte lesend an. Gemeinsame Kampagnenlager, Zugriffsverwaltung und Partykasse bleiben einem späteren Ausbau vorbehalten.

## Q27 · B09 – Gewichtseinheit

Gewichte und Traglast werden in Pfund geführt. Der Sprachwechsel ändert nur die Darstellung, beispielsweise „10 Pfund“ auf Deutsch und „10 lb“ auf Englisch. Eine metrische Umrechnung gehört nicht zum ersten Ausbau.

## Q28 · B09 – Standardtraglast

**Traglast**

Die Traglast ist das maximale Gewicht, das eine Figur gemäß dem Attribut aus GR07 und ihrer Größenkategorie tragen kann. Standardmäßig zählt Stärke.

- **TL1** Die Standardtraglast ergibt sich aus der wirksamen Stärke und dem Faktor der [Größenkategorie gemäß Q147](character-basics.md). Für kleine und mittelgroße Figuren gilt Stärke × 15 Pfund. Mira hat mit Stärke 12 eine Traglast von 180 Pfund.
- **TL2** Angelegte und mitgeführte Gegenstände einschließlich Behälterinhalten einmalig berücksichtigen.
- **TL3** Extern gelagerte Gegenstände ausschließen.
- **TL4** Im Inventar mitgeführtes Gewicht und Traglast anzeigen, etwa „72 / 180 Pfund“.
- **TL5** Bei Überschreitung visuell warnen. Bei 180 von 180 Pfund erscheint für Mira keine Warnung, bei 181 von 180 Pfund schon.
- **TL6** Im ersten Ausbau keine automatischen Auswirkungen auf Bewegung oder Attribute.

Die [Traglastregel GR07](../rules/inventory.md) bestimmt den Faktor je Größenkategorie.

## Q29 · B09 – Vermögen und Währungen

| ID | Münzart | DE | EN | Goldwert je Münze |
|---|---|---|---|---:|
| WÄ1 | Kupfer | KM | CP | 0,01 |
| WÄ2 | Silber | SM | SP | 0,1 |
| WÄ3 | Elektrum | EM | EP | 0,5 |
| WÄ4 | Gold | GM | GP | 1 |
| WÄ5 | Platin | PM | PP | 10 |

- **VM1** Bestand je Münzart führen.
- **VM2** Gesamtwert aller eigenen Münzen in der durch GR10 festgelegten Münzart anzeigen. Standardmäßig ist das Gold.
- **VM3** Münzen als stapelbare Inventargegenstände behandeln.
- **VM4** Münzstapel verschiedenen Behältern und Aufbewahrungsorten zuordnen.
- **VM5** Im Inventar eine gemeinsame Vermögensübersicht anzeigen.
- **VM6** Nach der Standardregel wiegen je 50 mitgeführte Münzen ein Pfund. Extern gelagerte Münzen bleiben gemäß TL3 unberücksichtigt.
- **VM7** Münzbestände nicht automatisch umwechseln.

Prüffall mit 20 GM im mitgeführten Geldbeutel und 100 GM im Lager ergibt 120 GM Gesamtwert und 0,4 Pfund mitgeführtes Münzgewicht.

Die [Währungsregel GR10](../rules/inventory.md) liefert Münzwerte, Gewicht und Anzeigewährung.

## Q22 · B02/B09 – Stiefel der Mondwacht

| ID | Eigenschaft | Wert |
|---|---|---|
| GE1 | Name | Stiefel der Mondwacht |
| GE2 | Herkunft | Eigener Gegenstand (Homebrew) |
| GE3 | Effekt | +5 Fuß Gehbewegung |
| GE4 | Voraussetzung | Angelegt |
| GE5 | Einstimmung | Nicht erforderlich |

Mira trägt die Stiefel. Ihre Gehbewegung beträgt 30 Fuß Basisbewegung + 5 Fuß durch die Stiefel = 35 Fuß. Liegen die Stiefel nur im Inventar, bleibt es bei sonst gleichen Werten bei 30 Fuß.

## Q23 · B09 – Aktivierung von Ausrüstungsboni

- **AU1** Im Besitz bedeutet, dass ein Inventareintrag für den Gegenstand existiert.
- **AU2** Angelegt bedeutet, dass die Figur den Gegenstand trägt oder verwendet.
- **AU3** Ob mindestens eine Wirkung Einstimmung erfordert, ergibt sich aus den Effektgruppen der Gegenstandsdefinition gemäß Q98.
- **AU4** Eingestimmt bedeutet, dass die Figur auf den konkreten Gegenstand eingestimmt ist.
- **AU5** Mitgeführt (`carried`) bedeutet, dass die Figur den Gegenstand direkt oder in einem mitgeführten Behälter bei sich hat. Diese Voraussetzung wird gemäß [Q221](../rules/effects.md) für jede Effektgruppe einzeln geprüft.

Die Tabelle beschreibt die Standardfälle für Ausrüstungsboni, die das Anlegen voraussetzen. Gemäß Q97 gelten die Voraussetzungen für die jeweilige Effektgruppe. F01 zeigt den Zustand und seine Auswirkungen lesend an. An- und Ablegen bleiben einer späteren Ausbaustufe vorbehalten.

| ID | Angelegt | Gruppe erfordert Einstimmung | Eingestimmt | Bonus aktiv |
|---|---|---|---|---|
| AB1 | Nein | Nein | – | Nein |
| AB2 | Ja | Nein | – | Ja |
| AB3 | Ja | Ja | Nein | Nein |
| AB4 | Ja | Ja | Ja | Ja |
| AB5 | Nein | Ja | Ja | Nein |

## Q24 · B09 – Einstimmungsplätze

**Einstimmungsplatz**

Ein Einstimmungsplatz ist durch die Einstimmung auf einen konkreten Gegenstand belegt, unabhängig davon, ob die Figur ihn angelegt hat.

- **EP1** Standardmäßig stehen drei Einstimmungsplätze zur Verfügung.
- **EP2** Permanente Boni aus Klassenmerkmalen können die Kapazität erhöhen.
- **EP3** Belegte Plätze automatisch aus dem Inventar ermitteln.
- **EP4** Eingestimmte, abgelegte Gegenstände belegen weiterhin einen Platz.
- **EP5** Im Inventar belegte Plätze und Kapazität mit Verweisen auf die eingestimmten Gegenstände anzeigen.

Im Prüffall ohne Kapazitätsbonus ergeben ES1 (eingestimmt und angelegt), ES2 (eingestimmt und abgelegt) und ES3 (Stiefel der Mondwacht, keine Einstimmung erforderlich) „Einstimmung · 2 von 3“. ES1 und ES2 sind Beispiele ohne Festlegung von Miras Besitz.

Die [Einstimmungsregel GR08](../rules/inventory.md) bestimmt die Grundkapazität vor weiteren Boni.
