# SP04 · Rettungswürfe, Fertigkeiten und weitere Übung

Die Spielerin kann einen Rettungswurf von einer Fertigkeitsprobe unterscheiden und bei beiden den Beitrag aus Übung nachvollziehen.

[Gesamtumfang und Stories](README.md) · LA4 · F01-US03 · [Prüfplan CT04, CT05](testing.md)

## Auswertung

Die Berechnung verwendet die [wirksamen Attribute und den Übungsbonus](character-basics.md). Sie ordnet die Beiträge nach ihrer Herkunft zu. Ein Wechsel des Übungsgrads einer Fertigkeit ändert keine Rettungswurfübung. NAV1 übernimmt die passive Wahrnehmung aus derselben Berechnung wie NAV2.

## Q08 · B04 – Rettungswürfe

- **RW1** Für jedes der sechs Attribute den Attributmodifikator berechnen.
- **RW2** Übung je Rettungswurf ausdrücklich am Charakter hinterlegen. Die Ableitung aus Klassen, Talenten und Merkmalen bleibt gemäß R06 einem späteren Regelkonzept vorbehalten.
- **RW3** Bei Übung den Übungsbonus gemäß Q07 einmal addieren.
- **RW4** Zusätzliche permanente Boni mit ihrer Herkunft gemäß R02 berücksichtigen.

Prüfbeispiel für Mira auf Stufe 5 mit Übungsbonus +3 ohne zusätzliche Boni.

| ID | Attribut | Modifikator | Übung | Rettungswurf |
|---|---|---:|---|---:|
| STR | Stärke | +1 | ja | +4 |
| DEX | Geschicklichkeit | +3 | ja | +6 |
| CON | Konstitution | +2 | nein | +2 |
| INT | Intelligenz | +0 | nein | +0 |
| WIS | Weisheit | +2 | nein | +2 |
| CHA | Charisma | −1 | nein | −1 |

[RI5–RI7](features.md) ergänzen die betroffenen Rettungswürfe und Fertigkeitsproben um Hinweise zu Vorteil und Nachteil. Anwendbare Voraussetzungen aus dem Charakterzustand sind bereits ausgewertet. Situative Einschränkungen bleiben mit Herkunft sichtbar. Die Hinweise verändern den angezeigten Zahlenbonus nicht.

## Q09 · B05 – Übungsgrade bei Fertigkeiten

**Übungsgrad**

Der je Fertigkeit explizit am Charakter hinterlegte Übungsgrad bestimmt, wie viel vom Übungsbonus gemäß Q07 zum Attributmodifikator addiert wird.

Für Heimlichkeit mit Geschicklichkeit 16 (Modifikator +3), Übungsbonus +3 und ohne weitere Boni gelten folgende Prüfwerte.

| ID | Übungsgrad | Beitrag aus Übung | Gesamtwert |
|---|---|---|---:|
| UG1 | Ungeübt | 0 | +3 |
| UG2 | Halbe Übung | Halber Übungsbonus, abgerundet | +4 |
| UG3 | Geübt | Einfacher Übungsbonus | +6 |
| UG4 | Expertise | Doppelter Übungsbonus | +9 |

Zusätzliche permanente Boni mit Herkunft gemäß R02 werden zum Ergebnis addiert.

## Q10 · B05 – Feste Standardzuordnung

Jede der 18 Standardfertigkeiten verwendet für die Berechnung das feste Standardattribut aus ihrem `SkillEntry` gemäß Q188. Der Charakterbogen zeigt das zugehörige Attribut je Fertigkeit an. Individuelle Zuordnungen und situative Wechsel gehören nicht zum ersten Ausbau von F01.

## Q11 · B05 – Nur passive Wahrnehmung

**PW1 · Passive Wahrnehmung**

Der Charakterbogen zeigt als einzigen passiven Fertigkeitswert die passive Wahrnehmung an. Nach der Standardregel ergibt sie sich aus 10 plus dem Gesamtbonus auf Wahrnehmung.

PW2, PW3 und weitere passive Fertigkeitswerte entfallen im ersten Ausbau von F01.

[GR09](../mechanics/basic-stats.md) bestimmt den Basiswert und die referenzierte Fertigkeit.

## Q30 · B06 – Weitere Übungsarten

| ID | Kategorie | Beispiele |
|---|---|---|
| ÜB1 | Sprachen | Gemeinsprache, Elfisch, Zwergisch |
| ÜB2 | Werkzeuge | Diebeswerkzeug, Kräuterkundlerausrüstung |
| ÜB3 | Rüstungen | Leichte, mittelschwere und schwere Rüstung |
| ÜB4 | Schilde | Schilde |
| ÜB5 | Waffen | Einfache Waffen, Kriegswaffen, einzelne Waffentypen |
| ÜB6 | Instrumente | Laute, Flöte |
| ÜB7 | Spielsets | Würfel, Spielkarten |
| ÜB8 | Fahrzeuge | Landfahrzeuge, Wasserfahrzeuge |

- **ÜB9** Kenntnisse über lokale Regeldefinitionen referenzieren.
- **ÜB10** Die Herkunft jeder Kenntnis hinterlegen, beispielsweise Klasse, Spezies oder Hintergrund.
- **ÜB11** Bei Waffen und Rüstungen ganze Kategorien und einzelne Typen unterstützen.
- **ÜB12** Für Werkzeuge, Instrumente und Spielsets die Übungsgrade UG1–UG4 gemäß Q09 verwenden.

Die Waffenübung bleibt unabhängig von der Wahl einer [Waffenmeisterschaft gemäß Q231](combat.md). Der Übungsbonus wird auch bei nutzbarer Meisterschaft nur einmal berücksichtigt.
