---
type: Specification
title: "SP07 · Zauber, Quellen und Vorschau"
description: "Die Spielerin erkennt, aus welcher Quelle ein Zauber stammt, ob er verfügbar ist und was sich bei einem höheren Grad ändert."
status: draft
scope: ["LA8 · Zauber, Quellen und Vorschau"]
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
    title: "Bestätigte Entscheidungen Q01–Q108, Q202–Q203, Q222–Q226, Q230 und Q232–Q233"
---

# SP07 · Zauber, Quellen und Vorschau

Die Spielerin erkennt, aus welcher Quelle ein Zauber stammt, ob er verfügbar ist und was sich bei einem höheren Grad ändert.

[Gesamtumfang und Stories](README.md) · LA8 · F01-US07 · [Prüfplan CT09, CT10](testing.md)

## Zusammenspiel der Ansichten

Jede Quelle verbindet die gemeinsame Zauberdefinition mit ihren eigenen Angaben. Die Vorschau verwendet die ausgewählte Quelle. [Zauberplätze und Kosten](features-and-resources.md) stammen aus der gemeinsamen Berechnung. Für den Übergang in die [Angriffsliste](combat.md) gelten ZV1–ZV6. Eine Vorschau verändert weder die Vorbereitung noch die Verfügbarkeit.

## Q34 · B10 – Zauberquellen

**Zauberquelle**

Eine Zauberquelle ist die konkrete Klasse, Unterklasse, Spezies, das Talent, der Gegenstand oder das individuelle Merkmal, durch das eine Figur Zugriff auf einen Zauber erhält.

| ID | Quelle | Beispiel |
|---|---|---|
| ZQ1 | Klasse | Waldläufer |
| ZQ2 | Unterklasse | Zusätzliche Unterklassenzauber |
| ZQ3 | Spezies | Angeborene Magie |
| ZQ4 | Talent | Magieinitiant |
| ZQ5 | Gegenstand | Magischer Zauberstab |
| ZQ6 | Individuelles Merkmal | Homebrew-Fähigkeit |

Derselbe Zauber kann über mehrere Quellen verfügbar sein. Die Zuordnungen teilen sich die Zauberdefinition. Zauberattribut, Vorbereitung, Verfügbarkeit und gegebenenfalls eigene Ressourcen hängen von der jeweiligen Quelle ab. Heilende Worte verwendet im Prüffall für die Klasse Weisheit (ZB1) und für das Talent Charisma (ZB2).

## Q35 · B10 – Zauberangriffsbonus und Rettungswurf-SG

Die jeweilige Zauberquelle bestimmt die Berechnungsart.

- **ZA1** Attributbasiert. Der Zauberangriffsbonus ergibt sich aus dem Modifikator des Zauberattributs, dem Übungsbonus und den für den Angriff geltenden permanenten Boni. Der Rettungswurf-SG ergibt sich aus 8, dem Modifikator des Zauberattributs, dem Übungsbonus und den für den SG geltenden permanenten Boni.
- **ZA2** Festwert. Der Wert stammt unmittelbar aus der Quelle, etwa SG 15 beim Zauberstab der Feuerbälle. Dies ist kein manueller Override gemäß Q04.

Prüfwerte für Miras Waldläuferklasse ohne zusätzliche Boni.

| ID | Eigenschaft | Ergebnis |
|---|---|---:|
| ZR1 | Weisheit | 15 |
| ZR2 | Weisheitsmodifikator | +2 |
| ZR3 | Übungsbonus auf Gesamtstufe 5 | +3 |
| ZR4 | Zauberangriffsbonus | +5 |
| ZR5 | Rettungswurf-SG | 13 |

## Q36 · B10 – Flexible Zauberliste

- **ZL1** Standardmäßig nach Zaubergrad gruppieren.
- **ZL2** Alternativ nach Zauberquelle gruppieren.
- **ZL3** Innerhalb einer Gruppe alphabetisch sortieren.
- **ZL4** Volltextsuche über Zaubernamen ermöglichen.
- **ZL5** Nach Verfügbarkeit, Favoriten, Konzentration und Ritual filtern.
- **ZL6** Zauberquelle und Vorbereitungsstatus direkt am Eintrag anzeigen.
- **ZL7** Vollständige Zauberdetails beim Öffnen eines Eintrags anzeigen.

## Q222 · Inaktive Gegenstandsquellen in der Zauberliste

B10 zeigt standardmäßig auch Zauber aus inaktiven Gegenstandsquellen, selbst wenn es für den Zauber keine aktive Quelle gibt. Der Eintrag nennt den Grund. Die Details zeigen die fehlenden Voraussetzungen und bei externer Lagerung den Lagerort. Der Filter „Nur verfügbare“ aus ZL5 prüft jede Quelle einzeln.

Im synthetischen Prüffall B2 erhält Mira Moonbeam über zwei Quellen. Der eingestimmte Schild liegt gemäß IS5 im Familienanwesen.

| ID | Quelle für Moonbeam | Standardansicht B10 | Filter „Nur verfügbare“ |
|---|---|---|---|
| ZQ7 | Waldläufer, im Prüffall vorbereitet | Vorbereitet | Sichtbar |
| ZQ8 | Schild des Mondes | Nicht mitgeführt | Ausgeblendet |

Die Details zu ZQ8 nennen das Familienanwesen (LO3). Die inaktive Quelle bleibt gemäß Q81 nachvollziehbar. Für B08 berücksichtigen Q32 und Q33 nur aktive Quellen. Die Filterauswahl in B10 ändert die Angriffsliste nicht.

## Q223 · Favoriten je Zauber und konkreter Quelle

Eine Favoritenmarkierung gehört zur Kombination aus Zauber und konkreter Quelle. Beim Schild des Mondes identifiziert die UUID des Inventareintrags das Exemplar. Andere Exemplare derselben Definition und andere Zauber desselben Schilds haben jeweils eigene Markierungen. F01 liest die gespeicherte Auswahl.

Im Prüffall Q222 ist nur Moonbeam über den Schild (ZQ8) favorisiert. Der Favoritenfilter in B10 zeigt ZQ8 auch im Familienanwesen (IS5). Zusammen mit „Nur verfügbare“ entfällt ZQ8. Die verfügbare Klassenquelle ZQ7 bleibt bei aktivem Favoritenfilter ausgeblendet.

B08 berücksichtigt die Markierung gemäß Q32 nur für ZQ8. Bleibt der Schild eingestimmt und wird wieder mitgeführt (IS3), erscheint diese Variante wieder in B08. Eine inaktive Quelle behält ihre Markierung. Die Regeln für Zauber mit Angriffswurf gelten je Quelle unabhängig vom Favoritenstatus.

[Q224](../persistence/character-document.md) ordnet die Markierungen der Figur zu. Die Liste `favoriteSpells` im Charakterdokument enthält je Favorit einen Verweis auf den Zauber und seine konkrete Quelle. [Q225](../persistence/character-document.md) unterscheidet über `source.grantKey` zwei Gewährungen desselben Zaubers durch dieselbe Quelle. Alternative Kostenoptionen einer Gewährung teilen die Favoritenmarkierung. Bei verschachtelten Gewährungen unterscheidet der Entwurf aus Q226 die Wege zum gleichen Merkmal über `source.featurePath`.

## Q37 · B10 – Zauberdetails

| ID | Bereich | Angaben |
|---|---|---|
| ZD1 | Identität | Name, Zaubergrad, Magieschule, Edition |
| ZD2 | Anwendung | Zeitaufwand, Reichweite, Wirkungsbereich, Dauer |
| ZD3 | Komponenten | Verbal, somatisch, materiell, Materialbeschreibung, Kosten, Verbrauch |
| ZD4 | Eigenschaften | Konzentration, Ritual |
| ZD5 | Wirkung | Beschreibung, Einschränkungen, besondere Bedingungen |
| ZD6 | Angriff | Angriffsart, Angriffsbonus oder Rettungswurf mit SG |
| ZD7 | Ergebnis | Schaden, Schadensart, Heilung, Würfelformel |
| ZD8 | Skalierung | Höhere Zaubergrade oder Charakterstufen |
| ZD9 | Charakterbezug | Zauberquelle, Zauberattribut, Vorbereitung, Favorit je Quelle gemäß Q223, fehlende Voraussetzungen und gegebenenfalls Lagerort gemäß Q222 |
| ZD10 | Referenz | Publikation, sprachabhängige Fundstelle und optionaler weiterführender Link gemäß Q202–Q203 |

Rechnerisch relevante Eigenschaften strukturiert erfassen. Komplexe Wirkungen und Sonderbedingungen bleiben gemäß R06 Beschreibungstext. Nicht zutreffende Angaben ausblenden.

## Q38 · B10 – Automatische Skalierung mit interaktiver Vorschau

- **SK1** Zaubertricks skalieren gemäß ihrer Definition automatisch mit der Charakterstufe.
- **SK2** Höhere Zaubergrade lassen sich in der Detailansicht auswählen.
- **SK3** Schaden, Heilung und Würfelformeln aktualisieren sich unmittelbar.
- **SK4** Die Vorschau verbraucht keine Ressourcen.
- **SK5** Komplexe Sonderwirkungen bleiben zunächst Beschreibungstext.

Bei mehreren getrennten Angriffen gemäß [Q230](combat.md) kann die Skalierung die Anzahl der Angriffe erhöhen. Die Vorschau zeigt die Anzahl sowie die Formel je Angriff. Für den Prüffall WK18 steigt die Anzahl von drei Angriffen auf Grad 2 auf vier Angriffe auf Grad 3. Je Angriff bleiben es 2W6.

Synthetischer Prüffall für einen Heilzauber mit Modifikator +2. Die Vorschau ergibt auf Grad 1 bis 4 der Reihe nach 2W8 + 2, 4W8 + 2, 6W8 + 2 und 8W8 + 2.

## Q39 · B10 – Alle zulässigen Grade mit Kennzeichnung

Die Vorschau lässt alle für den Zauber zulässigen Grade auswählen. Sie kennzeichnet, welche Grade die Figur über die betreffende Quelle grundsätzlich einsetzen kann. Ausschlaggebend ist die Kapazität, unabhängig vom aktuellen Verbrauch. Im Prüffall Q38 mit Kapazität bis Grad 2 sind Grad 1 und 2 verfügbar. Grad 3 und 4 bleiben mit dem Hinweis „Noch nicht verfügbar“ auswählbar.

## Q232 · Quellenspezifische Gradgrenzen und Kosten

Die Zauberdefinition bestimmt die Skalierung. Die konkrete Gewährung bestimmt die zulässigen Grade und Kostenoptionen. Die Mechanics ermitteln pro Quelle und Vorschaugrad die zulässigen Optionen, die benötigten Mengen und die Verfügbarkeit gemäß Q39 und Q44. Der Filter in Q222 und die Vorschau beachten auch die Aktivierung der Quelle.

| ID | Synthetischer Feuerball | Grad 3 | Grad 4 | Grad 5 | Grad 6 |
|---|---|---|---|---|---|
| ZK1 | Klasse mit Plätzen bis Grad 4 | 1 Platz Grad 3 | 1 Platz Grad 4 | Noch nicht verfügbar | Noch nicht verfügbar |
| ZK2 | Stab mit 7 Ladungen und höchstens 3 je Einsatz | 1 Ladung | 2 Ladungen | 3 Ladungen | Über diesen Stab nicht zulässig |

Bei ZK1 zeigt die Vorschau auch für die höheren Grade den benötigten Platz des jeweiligen Grads und die fehlende Kapazität. Bei ZK2 gilt SG 15. Höhere Klassenplätze und die Gesamtkapazität des Stabs ändern die Grenze pro Einsatz nicht. Die allgemeine Formel für Grad 6 bleibt gemäß Q39 einsehbar. Eine über diese Quelle unzulässige Option ist als solche gekennzeichnet.

Im zweiten Prüffall gewährt ein Talent denselben Zauber über zwei alternative Kostenoptionen. ZK3 nutzt eine freie Anwendung pro langer Rast. ZK4 nutzt einen zulässigen Zauberplatz. ZK3 kostet eine Anwendung aus dem eigenen Vorrat und keinen Platz. ZK4 kostet nur den Platz. Eine verfügbare Option genügt für den jeweiligen Grad. Innerhalb einer Option gelten alle Kosten gemeinsam. Ein Wechsel der Vorschau verändert weder Vorräte noch Vorbereitung oder Favoriten.

Die Zahl regulär vorbereiteter Zauber, freie Anwendungen und Zauberplätze bleiben getrennt. Im Prüffall WK10 belegt ein zusätzlich dauerhaft vorbereiteter Zauber keinen der sechs regulären Plätze der Vorbereitungsliste. Seine drei freien Anwendungen erhöhen weder die Zahl der vorbereitbaren Zauber noch die Zauberplätze.

Für Schadensboni gelten [SB1–SB3](combat.md). Bei höherem Grad kann sich die Anzahl der Angriffe ändern. Die Vorschau wendet den Bonus entsprechend seiner Häufigkeit an.
