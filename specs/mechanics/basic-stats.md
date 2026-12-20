# Grundwerte und Stufenprogression

[Grundregeln](README.md) · [Mechanics](mechanics.md) · [Prüffälle](testing.md)

Die Eingaben und Sollwerte für Mira stehen in [Q105–Q106](../character-sheet/character-basics.md). Das [Charakterdokument](../persistence/character-document.md) bewahrt historische Entscheidungen. Die folgenden Regeln berechnen daraus die wirksamen Werte.

**Liefergrenze.** F01 wertet gespeicherte, gültige Wahlen aus und zeigt die aktuell wirksamen Grenzen und Beiträge. Bei Q166–Q168 gehören die erneute Zulässigkeitsprüfung zum Erwerbszeitpunkt und das Ablehnen einer Wahl zum späteren Ausbau GM3. Reihenfolge, Herkunft und explizite Grenzen bleiben dafür erhalten.

## Q166 · Entscheidungen im Erwerbskontext prüfen

`character-mechanics` prüft eine Wahl anhand der für ihren Erwerb maßgeblichen Voraussetzungen. Bei einer Attributserhöhung zählen der Basiswert und die bis zur Wahl wirksamen dauerhaften Erhöhungen. Ausrüstungsboni bleiben bei dieser Prüfung auch dann außen vor, wenn der Gegenstand bereits angelegt ist. Spätere Änderungen fließen nicht rückwirkend in die Prüfung ein.

Für die gewählte Erhöhung wird die ungekürzte Summe mit der aufgelösten Wahlgrenze gemäß Q168 verglichen. Anschließend bestimmt die reguläre Attributsberechnung gemäß Q52 den aktuellen Wert mit allen aktiven Beiträgen. AR5 wendet die geltende Obergrenze an. Der Gegenstand liefert seinen vollständigen Bonus, auch wenn dieser den Endwert momentan nicht verändert.

| ID | Synthetischer Prüffall | Ergebnis |
|---|---|---|
| VA1 | KON vor der Wahl ohne Ausrüstungsboni | 18 |
| VA2 | Gewählte dauerhafte Erhöhung | +2 KON |
| VA3 | Prüfung bei `maximum` 20 | 18 + 2 = 20, zulässig |
| VA4 | Schild mit +2 KON bereits vor der Wahl oder erst danach angelegt | Vor der Wahl mit Schild 20, nach der Wahl mit Schild 22 vor AR5 |
| VA5 | Aktuelle Obergrenze 20 | Wirksame KON 20. Nach der Wahl bleibt KON auch beim Ablegen des Schilds 20. |

Gemäß AR12 zeigt die Detailansicht die dauerhafte Erhöhung, den aktiven Schildbonus und die Begrenzung getrennt. Das Beispiel dient der Prüfung der Berechnung und ändert Miras Referenzdaten aus Q106 nicht.

## Q167 · Feste oder dynamische Obergrenze einer Attributswahl (präzisiert durch Q168)

Die Wahl kann eine feste Grenze angeben oder die dauerhafte Obergrenze des jeweiligen Attributs verwenden. Q168 legt die Schreibweise und Auflösung fest.

| ID | `maximum` | Bedeutung | Beispiel mit dauerhafter KON 20, dauerhafter Grenze 22 und Wahl +2 KON |
|---|---|---|---|
| Q167-M1 | `20` | Die Zahl ist die feste Grenze dieser Wahl. | 22 überschreitet 20. Die Wahl ist unzulässig. |
| Q167-M2 | Feld fehlt | Maßgeblich ist die dauerhafte Obergrenze des jeweiligen Attributs im Erwerbskontext. | 22 ist zulässig. |

Bei Q167-M2 zählen nur die zu diesem Zeitpunkt maßgeblichen dauerhaften Beiträge zur Obergrenze. Ausrüstung und spätere Erhöhungen der Grenze beeinflussen diese Prüfung nicht. AR5 bestimmt weiterhin den aktuell wirksamen Wert.

## Q168 · Optionale numerische Wahlgrenze

Die Mechanics ermitteln je wählbarem Attribut eine numerische Grenze für Validierung und Darstellung. Fehlt `maximum`, gilt die dauerhafte Obergrenze des Attributs im Erwerbskontext (MK1). Eine explizite Zahl ersetzt diese Grenze ausschließlich für die konkrete Erhöhung (MK2). Die Wahlgrenze darf niedriger oder höher als die allgemeine Obergrenze sein.

Bei dauerhafter KON 20 und regulärer Grenze 20 scheitert eine Wahl von +1 ohne eigenes Maximum. Eine Wahl von +1 mit `maximum: 30` darf KON auf 21 erhöhen. Die 30 gilt ausschließlich für diese Wahl. Für spätere Wahlen bleibt die allgemeine Grenze unverändert. AR5 erhält die rechtmäßig erworbene KON 21 gemäß Q172.

## Q168.1 · Berechnete Attributsobergrenzen

Die Grundregel aus dem Kompendium liefert beispielsweise `{"default": 20}`. Die alternative Homebrew-Regel `{"default": 22, "abilities": {"intelligence": 16}}` liefert für Intelligenz 16 und für die übrigen fünf Attribute 22. Die Auswahl erfolgt gemäß Q169 im Regelkontext. Die Auswertung berücksichtigt den Erwerbskontext gemäß Q166–Q168.1.

- **Q168.1-MG1** Die Mechanics berechnen die Obergrenzen je Attribut. PS-D2 enthält keine vorberechneten Maxima.
- **Q168.1-MG2** Die Grundregel `abilityScoreMaximum` enthält den Standardwert `default`. Ein vorhandener Eintrag in `abilities` legt für das genannte Attribut einen abweichenden Grundwert fest. Alle anderen Attribute verwenden `default`.
- **Q168.1-MG3** Der Regelkontext bestimmt die verwendete Grundregel. Für Mira gilt der Standardwert 20 gemäß AR8. Eine Kampagne kann später eine eigene Grundregel aus Homebrew auswählen.
- **Q168.1-MG4** Explizite Effekte gemäß AM3 können die Obergrenze einzelner Attribute verändern. Die Regel für die Obergrenze und ein Bonus auf den Attributswert sind getrennte Beiträge.
- **Q168.1-MG5** Die dauerhafte Obergrenze berücksichtigt die Grundregel und die maßgeblichen dauerhaften Beiträge. Für Q167-M2 gilt sie im Erwerbskontext. Die aktuelle allgemeine Obergrenze berücksichtigt zusätzlich aktive Ausrüstung und geht gemäß Q172 als KW2 in AR5 ein.

| ID | Beitrag im synthetischen Beispiel | KON-Obergrenze |
|---|---|---:|
| MX11 | Grundregel des Kompendiums | 20 |
| MX12 | Zusätzlich +2 durch ein dauerhaftes Klassenmerkmal | 22 |
| MX13 | Zusätzlich +2 durch den angelegten Schild | 24 |

Für eine dynamische Wahl nach MX12 gilt auch mit Schild die Grenze 22. Nach dem Ablegen des Schilds sinkt die wirksame Obergrenze von 24 auf 22. Der Schild in MX13 verändert die Obergrenze. Der Schild in VA4 erhöht den Attributswert.

## Q172 · Dauerhaft erworbenen Attributswert erhalten

AR5 verwendet für die abschließende Begrenzung den höheren Wert aus KW1 und KW2. Die Mechanics berechnen alle drei Werte bei der Auswertung. Das Charakterdokument enthält weiterhin nur die Berechnungsgrundlagen.

| ID | Wert | Bedeutung |
|---|---|---|
| KW1 | `permanentAbilityScore` | Dauerhafter Attributswert aus der Basis und den zulässigen dauerhaften Beiträgen einschließlich der Erhöhungen gemäß Q168. Ausrüstung bleibt außen vor. |
| KW2 | `abilityScoreMaximum` | Allgemeine Obergrenze im aktuellen Zustand gemäß Q168.1 einschließlich aktiver Änderungen der Grenze. |
| KW3 | `effectiveMaximum` | Für AR5 gilt `max(abilityScoreMaximum, permanentAbilityScore)`. |

Der Endwert ist das Minimum aus dem Ergebnis von AR4 und KW3. Eine früher zulässige Erhöhung von 20 auf 21 mit `maximum: 30` bleibt so erhalten. Für eine spätere Wahl ohne eigenes Maximum gilt weiterhin die dauerhafte Obergrenze im Erwerbskontext gemäß Q166–Q168. KW3 beeinflusst diese Prüfung nicht.

| ID | Synthetischer Fall bei KW1 = 21 und dauerhafter Grenze 20 | Wert vor AR5 | KW2 | KW3 | Wirksame KON |
|---|---|---:|---:|---:|---:|
| KA1 | Ohne Schild | 21 | 20 | 21 | 21 |
| KA2 | Schild mit +2 KON | 23 | 20 | 21 | 21 |
| KA3 | Schild mit +2 KON und +2 auf die Obergrenze | 23 | 22 | 22 | 22 |
| KA4 | Schild mit +2 KON und +4 auf die Obergrenze | 23 | 24 | 24 | 23 |

Eine erzwungene Absenkung durch Sonderwirkungen wie Flüche bleibt dem späteren Regelkonzept vorbehalten.

## Q174 · GR02 – Übungsbonus nach Stufengrenzen

Die `progression` der Grundregel GR02 enthält je Eintrag die inklusive untere Stufengrenze `levelFrom` und den Wert `value` gemäß Q174.1. Für die Gesamtstufe gemäß Q05 gilt der Wert der höchsten erreichten Grenze. Damit gilt ein Eintrag bis unmittelbar vor die nächste Grenze. Ü1–Ü5 beschreiben die Standardwerte.

### Q174.1 · Feldname der unteren Stufengrenze

In `levelFrom` steht der Fachbegriff `level` vor der Angabe der Bereichsgrenze. Der Eintrag `{"levelFrom": 5, "value": 3}` gilt in der Standardprogression für die Gesamtstufen 5 bis 8.

## Q175 · Wiederverwendbare Stufenprogression

Eine `LevelProgression<T>` enthält Einträge mit der inklusiven Stufengrenze `levelFrom` und dem zugehörigen fachlichen Wert `value` vom Typ `T`. Die aufrufende Mechanik bestimmt die maßgebliche Stufe. Für eine erreichte Grenze liefert `resolveProgression` den Wert der höchsten erreichten Grenze gemäß Q174.

| ID | Anwendungsfall | Wert | Bezugsgröße |
|---|---|---|---|
| LP1 | Übungsbonus (GR02) | Zahl | Gesamtstufe |
| LP2 | Schaden eines klassenabhängigen Merkmals | Würfelangabe | Klassenstufe |
| LP3 | Ressourcenkapazität einer Klasse | Zahl | Klassenstufe |
| LP4 | Stufenabhängiger Schaden eines Zaubertricks | Würfelangabe | Gesamtstufe |
| LP5 | Stufenabhängige Anzahl der Angriffe einer Klasse | Zahl | Klassenstufe |

LP2–LP5 illustrieren die Wiederverwendung. Die konkrete Struktur von Würfelangaben und der Umfang der unterstützten Regeln bleiben den jeweiligen Mechaniken vorbehalten.

## Q176 · Verfügbarkeit und Beginn einer Progression

- **LP6** Die gewährende Quelle bestimmt, ab wann eine Fähigkeit verfügbar ist. Die zuständige Mechanik wertet deren Progression erst aus, wenn die Fähigkeit gewährt wurde.
- **LP7** Liegt die übergebene Stufe unter der ersten Grenze, liefert `resolveProgression` den Wert `undefined`. Ein explizit hinterlegter Wert `0` bleibt erhalten.
- **LP8** Die aufrufende Mechanik bestimmt, ob ein fehlender Wert fachlich zulässig ist. Eine noch nicht gewährte Ressource und eine gewährte Ressource mit Kapazität null sind unterschiedliche Fälle.
- **LP9** Bei GR02 muss bereits für Gesamtstufe 1 ein Wert vorliegen. Diese Anforderung wird bei der Prüfung der Regeldefinition für Kompendium und Homebrew durchgesetzt.

## Q177 · Gültige Stufenprogressionen

Für Kompendium und Homebrew gelten dieselben Anforderungen an `LevelProgression<T>`. Die Prüfung weist fehlerhafte Listen zurück. Ein späterer Editor kann die Einträge vor der Übergabe sortieren.

- **LP10** Jede Progression enthält mindestens einen Eintrag.
- **LP11** `levelFrom` ist eine positive ganze Zahl. Die zuständige Mechanik bestimmt den gültigen Stufenbereich. Das allgemeine Schema setzt keine Obergrenze von 20.
- **LP12** Jede Stufengrenze kommt innerhalb der Progression höchstens einmal vor.
- **LP13** Die Einträge müssen bereits streng aufsteigend nach `levelFrom` geordnet sein.
- **LP14** Jeder Wert `value` erfüllt das für die konkrete Regel vorgegebene Schema.
- **LP15** Die Werte dürfen steigen, sinken oder gleich bleiben. Die Sortiervorgabe betrifft ausschließlich die Stufengrenzen.

## Q182 · GR04 – Grundregel für Trefferpunkte

Die Quelldatei `core/rule/hit-points.json` enthält die Parameter der Grundregel. Der Builder erzeugt daraus den `RuleEntry` mit der ID `core:rule:hit-points` und dem Typ `rule`. Die folgenden Angaben liegen im erzeugten Eintrag unter `data`.

```json
{
  "mechanic": "hitPoints",
  "ability": "constitution",
  "firstLevel": "hitDieMaximum",
  "gainMinimum": 1
}
```

| ID | Feld | Bedeutung |
|---|---|---|
| HP-A | `ability` | Attribut für den dauerhaften Modifikator beim Erwerb und den aktuell wirksamen Modifikator bei der Berechnung der maximalen TP. Im Standardfall gilt KON. |
| HP-B | `firstLevel` | Für die erste Charakterstufe ist `"hitDieMaximum"` der einzige unterstützte Wert. Es gilt das Maximum des Trefferwürfels der Startklasse gemäß Q16. |
| HP-C | `gainMinimum` | Mindestzuwachs je weiterer Charakterstufe. Der Ausgleich gemäß Q178–Q180 verwendet den beim Aufstieg geltenden Wert. |

Der `RuleSetEntry` verweist unter `data.rules.hitPoints` auf `core:rule:hit-points`. Der Regelkontext kann GR04 gemäß Q169 ersetzen. Der Trefferwürfel bleibt Teil der Klassendefinition. Die Stufeneinträge enthalten Wurf und Ausgleich gemäß Q181.

## Q178 · GR04 – Ursprünglichen TP-Mindestzuwachs erhalten

Ab der zweiten Charakterstufe bestimmt die Mechanik für jeden Aufstieg den Ausgleich, der beim Erwerb zum Erreichen des Mindestzuwachses nötig war. Im Standardfall gilt `max(0, 1 − (TP-Wurf + damaliger dauerhafter KON-Modifikator))` gemäß Q179. Dieser Ausgleich bleibt bei späteren Änderungen der Konstitution erhalten. Der aktuelle KON-Modifikator geht weiterhin genau einmal je Charakterstufe in die maximalen TP ein. Für die Startstufe gilt Q16.

| ID | Synthetisches Beispiel | KON 8 beim Aufstieg | Später KON 10 |
|---|---|---:|---:|
| HP1 | Startklasse mit W10 | 10 − 1 = 9 | 10 + 0 = 10 |
| HP2 | Zweite Charakterstufe mit Wurf 1 und ursprünglichem Ausgleich 1 | 1 − 1 + 1 = 1 | 1 + 0 + 1 = 2 |
| HP3 | Maximale TP ohne weitere Boni | 10 | 12 |

Der Ausgleich ist keine zusätzliche manuelle TP-Eingabe.

## Q179 · Dauerhafte Konstitution für den TP-Mindestzuwachs

Für den Ausgleich gemäß Q178 zählt der dauerhafte Modifikator des durch GR04 bestimmten Attributs im Erwerbskontext. Ausrüstung bleibt bei diesem Schritt auch dann außen vor, wenn sie beim Aufstieg aktiv ist. Für die aktuellen maximalen TP zählt weiterhin der wirksame Modifikator einschließlich aktiver Ausrüstung einmal je Charakterstufe.

Im synthetischen Beispiel aus HP1–HP3 hat die Figur dauerhaft KON 8 (HK1). Ein Schild erhöht die wirksame KON auf 10 (HK2). Beim Aufstieg auf Stufe 2 mit Wurf 1 (HK5) ergibt der dauerhafte Modifikator −1 (HK3) einen Ausgleich von 1. Der wirksame Modifikator 0 (HK4) fließt in die aktuellen maximalen TP ein.

| ID | Zustand auf Stufe 2 | Maximale TP |
|---|---|---:|
| HK6 | Schild angelegt | 10 + 1 + 1 + 2 × 0 = 12 |
| HK7 | Schild abgelegt | 10 + 1 + 1 + 2 × (−1) = 10 |
| HK8 | Dauerhafte KON später auf 10 erhöht, ohne Schild | 10 + 1 + 1 + 2 × 0 = 12 |

Der beim Erwerb maßgebliche Ausgleich bleibt in allen drei Fällen gleich. Gemäß [Q180 und Q180.1](../persistence/character-document.md) wird er beim Aufstieg einmalig berechnet und als `hitPointRollAdjustment` am Stufeneintrag gespeichert. Bei der Berechnung der maximalen TP zählt jeder gespeicherte Ausgleich genau einmal.

## Q183 · GR05 – Gemeinsame Formel für die Rüstungsklasse

### Daten der RK-Formel

Die Grundregel `armorClass` enthält die Formel für Figuren ohne Rüstung unter `unarmored`. Die folgenden Quelldaten bilden AF1 ab.

```json
{
  "mechanic": "armorClass",
  "unarmored": {
    "base": 10,
    "modifiers": [{ "ability": "dexterity" }]
  }
}
```

Eine Rüstungsdefinition enthält unter `armorClass` dieselbe Struktur. Beispiel für AF3 mit einer Obergrenze für den GES-Beitrag gemäß Q183.

```json
{
  "armorClass": {
    "base": 14,
    "modifiers": [{ "ability": "dexterity", "maximum": 2 }]
  }
}
```

Das Kompendium verwendet für beide Felder ein gemeinsames Teilschema. Die Mechanics werten die Parameter vom Typ `ArmorClassParameters` gemäß Q138 und Q192.2 unabhängig vom Schema aus. Der Grenzwert eines Beitrags bezieht sich allein auf dessen Modifikator. Die Attributsobergrenzen aus Q168.1 bleiben unverändert.

### Auswertung

Die Grundregel für Figuren ohne Rüstung und die Definitionen angelegter Rüstungen verwenden denselben Parametertyp `ArmorClassParameters` gemäß Q192.2. Er enthält einen Basiswert `base` und eine Liste `modifiers`. Jeder Eintrag vom Typ `ArmorClassModifierParameters` benennt mit `ability` das Attribut und kann mit `maximum` den Beitrag seines Modifikators nach oben begrenzen. Ein negativer Modifikator bleibt bei einer positiven Obergrenze erhalten. Bei leerer Liste gilt allein der Basiswert.

| ID | Beispiel | Basis | Beiträge vor zusätzlichen Effekten |
|---|---|---:|---|
| AF1 | Ohne Rüstung | 10 | GES-Modifikator |
| AF2 | Leichte Rüstung | 12 | GES-Modifikator |
| AF3 | Mittlere Rüstung | 14 | GES-Modifikator, höchstens +2 |
| AF4 | Schwere Rüstung | 18 | Keine |
| AF5 | Synthetische Homebrew-Grundregel | 12 | GES- und WE-Modifikator |
| AF6 | Mögliches späteres Klassenmerkmal | 10 | GES- und KON-Modifikator |

Die Mechanics werten die Beiträge einer Formel gemeinsam aus. Zusätzliche RK-Boni aus aktiven Effekten bleiben mit ihrer jeweiligen Quelle separat ausgewiesen. AF6 illustriert die Struktur. Besondere Klassenformeln bleiben gemäß Q12 außerhalb von F01.

## Q184 · Automatische Auswahl der höchsten zulässigen RK

Die Mechanics prüfen zuerst, welche Formeln für die aktuelle Ausrüstung und die aktiven Quellen zulässig sind. Sie ermitteln je zulässiger Formel die erreichbare RK einschließlich der jeweils anwendbaren Boni und verwenden den höchsten Gesamtwert. In das Ergebnis geht genau eine Formel ein. Jeder anwendbare Bonus zählt dabei einmal. Die Herkunft der Beiträge bleibt gemäß R02 nachvollziehbar.

Für F01 gilt weiterhin Q12. Bei angelegter Rüstung gilt deren Formel, andernfalls GR05. Eine höhere rechnerische RK ohne Rüstung macht diese Formel bei angelegter Rüstung nicht zulässig. Der Bogen speichert keine Formelauswahl.

**Q184-LA1** Höchstens ein angelegtes Exemplar darf eine Rüstungsformel liefern. Mehrere solche Exemplare widersprechen dem Lesevertrag und führen zu [HTTP4](../character-sheet/api.md). Auch die Mechanics weisen diesen Zustand unabhängig von der Reihenfolge der Exemplare ab. Abgelegte Rüstungen bleiben im Inventar.

| ID | Synthetisches Beispiel für spätere konkurrierende Formeln | RK vor gemeinsamen Boni |
|---|---|---:|
| RF-A | Grundregel mit 10 + GES-Modifikator | 13 |
| RF-B | Klassenmerkmal mit 10 + GES- und KON-Modifikator | 15 |
| RF-C | Magische Wirkung mit 13 + GES-Modifikator | 16 |

Sind alle drei Formeln zulässig, gilt im Beispiel RF-C. Besondere Klassenformeln, temporäre Zauberwirkungen und eine manuelle Formelauswahl bleiben außerhalb von F01.

## Q185 · GR06 – Ein maßgebliches Attribut für die Initiative

Die Quelldatei `core/rule/initiative.json` enthält die Grundregel für IN1.

```json
{
  "mechanic": "initiative",
  "ability": "dexterity"
}
```

Der Standardregelsatz verweist über `data.rules.initiative` auf `core:rule:initiative`. Der Regelkontext kann GR06 gemäß Q209 ersetzen. Die Mechanics verwenden den Modifikator des wirksamen Werts genau eines Attributs. Homebrew kann dafür etwa `wisdom` wählen. Zusätzliche permanente Beiträge aus Effekten zählen weiterhin unter IN2 mit ihrer jeweiligen Herkunft. IN3 bleibt abgeleitet.

## Passive Wahrnehmung aus dem Fertigkeitsbonus gemäß GR09 und [Q188](../compendium/entries.md)

Die Quelldatei `core/rule/passive-perception.json` verweist auf die Fertigkeitsdefinition für Wahrnehmung.

```json
{
  "mechanic": "passivePerception",
  "base": 10,
  "skillId": "core:skill:perception"
}
```

Der aktive Regelsatz wählt GR09 über `data.rules.passivePerception`. Die Mechanics addieren zum Basiswert den bereits berechneten Gesamtbonus der referenzierten Fertigkeit aus Q09. Attributsmodifikator, Übungsanteil und permanente Fertigkeitsboni gehen so jeweils einmal in PW1 ein. NAV1 und NAV2 zeigen dasselbe Ergebnis. Q11 begrenzt F01 weiterhin auf einen passiven Wert.
