# Regelkern und Berechnungsergebnisse

[ADR 0007](../../docs/adr/0007-mechanics.md) · [Grundregeln](README.md) · [Effekte](effects.md) · [Prüffälle](testing.md)

Der Aufruf für die gesamte Figur liefert einen zusammenhängenden Satz sprachunabhängiger Ergebnisse. Die [Frontend-Anwendungsschicht](../character-sheet/frontend.md) verwendet ihn für alle Ansichten.

## Q63 · Berechnungen im Frontend

- **BL1** Eigenständige, frameworkunabhängige TypeScript-Fachlogik.
- **BL2** Reine Berechnungsfunktionen ohne Vue-, Datenbank- oder Netzwerkabhängigkeiten.
- **BL3** Der BFF liefert Basisdaten, Regeldefinitionen und Charakterzuordnungen.
- **BL4** Berechnete Ergebnisse enthalten die zugehörigen Berechnungsschritte.
- **BL5** Abgeleitete Werte grundsätzlich nicht zusätzlich persistieren.
- **BL6** Der BFF verantwortet Datenintegrität, Zugriffsrechte und spätere serverseitige Validierung.

## Q79 · ARK2 – Gemeinsame Kreaturenmechaniken

**Kreaturenmechaniken (creature-mechanics)**

Das eigenständige TypeScript-Paket enthält von Anfang an die für Charaktere und Monster gemeinsamen Berechnungen, etwa Attributmodifikatoren und Rettungswürfe.

Charakterspezifische Regeln wie Stufenentwicklung verbleiben in character-mechanics. DG1 erlaubt den Zugriff von character-mechanics auf öffentliche Einstiegspunkte von creature-mechanics. DG3 verbietet die Gegenrichtung. ARK8 gilt für beide Pakete. Eigene Pakete für Monster, Kampf und Begegnungen folgen erst bei konkretem Bedarf.

## Q80 · Explizite fachliche Eingabedaten

- **FM1** Jede Berechnung erhält nur die fachlich benötigten Eingaben.
- **FM2** Eingabedaten sind unveränderlich.
- **FM3** Berechnungen sind deterministisch und frei von Seiteneffekten.
- **FM4** Gemeinsame fachliche Werttypen dürfen wiederverwendet werden.
- **FM5** Auf eine Vererbungshierarchie aus Creature, Character und Monster verzichten.
- **FM6** Kein vollständiges Charakterobjekt als universeller Parameter für einzelne Berechnungen.
- **FM7** Die Herkunft der Eingabewerte bleibt für die Berechnungsdetails gemäß Q62 nachvollziehbar.

Im Prüffall Q08 ergeben Miras Geschicklichkeitsmodifikator +3 und ihr Übungsbonus +3 bei vorhandener Übung ohne zusätzliche Boni einen Rettungswurf von +6. Die gemeinsame Berechnung benötigt keine Stufenhistorie.

## Q81 · Strukturierte Berechnungsergebnisse mit Verweisen

**Berechnungsergebnis**

Ein fachliches Berechnungsergebnis verbindet den ermittelten Wert mit seinen Beiträgen, Rechenschritten und Verweisen auf die zugrunde liegenden Quellen oder Zwischenergebnisse.

- **BR1** Ergebnis und Berechnungsgrundlage entstehen gemeinsam.
- **BR2** Jede fachlich relevante Berechnung liefert ein strukturiertes Ergebnis.
- **BR3** Zwischenergebnisse haben eine eigene Identität und können referenziert werden.
- **BR4** Einzelne Beiträge enthalten ihre Herkunft und den angewandten Rechenschritt.
- **BR5** Inaktive und situative Beiträge werden getrennt ausgewiesen.
- **BR6** Der Regelkern liefert sprachunabhängige Informationen.
- **BR7** Die Oberfläche entscheidet über Darstellung und Detailtiefe.
- **BR8** Einfache interne Hilfsfunktionen dürfen primitive Werte zurückgeben.

Rettungswürfe und Fertigkeiten können auf dasselbe Ergebnis für den Übungsbonus verweisen. BL5 gilt weiterhin.

## Q82 · ARK5 – Explizite Berechnungsreihenfolge

- **BG1** Die fachliche Berechnungsreihenfolge liegt vollständig innerhalb der Mechanics-Pakete.
- **BG2** Reine Funktionen erhalten benötigte Zwischenergebnisse explizit.
- **BG3** Gemeinsame Zwischenergebnisse innerhalb eines Berechnungsdurchlaufs wiederverwenden.
- **BG4** Bei fachlichen Änderungen zunächst die betroffene Figur vollständig neu berechnen.
- **BG5** Vue löst die Neuberechnung reaktiv aus. Die fachliche Reihenfolge bleibt im Regelkern.
- **BG6** Keine generische Laufzeitauflösung von Berechnungsabhängigkeiten.
- **BG7** Zirkuläre fachliche Abhängigkeiten durch den Entwurf ausschließen.
- **BG8** Inkrementelle Neuberechnung oder Memoisierung erst bei nachgewiesenem Bedarf einführen.

Beim Anlegen des eingestimmten Amuletts ändert sich Miras Konstitution von 14 auf 19. Der neue Modifikator +4 geht sowohl in die maximalen TP (52) als auch in den ungeübten KON-Rettungswurf (+4) ein. Beim Ablegen gelten wieder 42 maximale TP und +2 für den Rettungswurf.

## Q83 · Öffentliche Schnittstelle des Regelkerns

- **PS1** character-mechanics bietet fachliche Operationen über explizite öffentliche Einstiegspunkte an.
- **PS2** Die vollständige Charakterberechnung erhält einen zentralen Einstiegspunkt.
- **PS3** Vorschauen verwenden dieselbe Berechnungslogik wie der endgültige Charakterbogen.
- **PS4** Interne Berechnungsfunktionen bleiben standardmäßig paketintern.
- **PS5** Das Frontend kennt keine fachliche Berechnungsreihenfolge.
- **PS6** Das Frontend greift zunächst ausschließlich über character-mechanics auf Charakterberechnungen zu. ARK8 gilt weiterhin.
- **PS7** creature-mechanics bleibt unabhängig für weitere Mechanics-Pakete verwendbar.
- **PS8** Öffentliche Operationen entstehen erst mit dem jeweiligen Anwendungsfall.

## Fachliche Feldnamen und Parametertypen gemäß [Q192.1](spellcasting.md#q1921--mc3--beitrag-zur-gemeinsamen-zauberwirkerstufe)

Felder für Berechnungsparameter tragen den fachlichen Namen der Größe, die sie bestimmen. Der TypeScript-Typ des Parameterobjekts erhält den Zusatz `Parameters`. Die ausführbare Berechnung liegt in den Mechanics. Für MC3 heißen das Feld `casterLevelContribution`, der fachliche Eingabetyp `CasterLevelContributionParameters` und die Funktion `calculateCasterLevelContribution`. Die Paketgrenzen aus Q138 bleiben bestehen.

## Q192.2 · Parametertypen für die Rüstungsklasse

Für die RK-Formel gemäß Q183 liefern sowohl `unarmored` in GR05 als auch `armorClass` auf einer Rüstung die Eingaben für `calculateArmorClass`. Der gemeinsame Eingabetyp heißt `ArmorClassParameters`, die Einträge in `modifiers` haben den Typ `ArmorClassModifierParameters`. Die Mechanics begrenzen die Beiträge und addieren sie zum Basiswert. Zusätzliche Effekte bleiben gesondert nachvollziehbar.

## Stufenprogression in Schema und Mechanics gemäß [Q175](basic-stats.md#q175--wiederverwendbare-stufenprogression)

Gemäß Q79 gehören der fachliche Typ `LevelProgression<T>` und die gemeinsame Auswertung `resolveProgression` zunächst zu `character-mechanics`. Die Auswertung erhält die Progression und die von der aufrufenden Mechanik bestimmte Stufe. Die [Anwendungsfälle LP1–LP5](basic-stats.md) unterscheiden sich in Bezugsgröße und Werttyp.

In `compendium/schema/` beschreibt ein wiederverwendbares Schema die Struktur aus `levelFrom` und `value`. Die jeweilige Definition liefert das Schema für `value`. Der Adapter überführt die geprüften Daten in die fachlichen Eingaben gemäß Q138. Die vorhandenen Importgrenzen gelten auch für Typen. Ein zusätzliches Paket entfällt.

## Rückgabewert vor der ersten Stufengrenze gemäß [Q176](basic-stats.md#q176--verfügbarkeit-und-beginn-einer-progression)

Der Rückgabetyp von `resolveProgression<T>` ist `T | undefined`. Die Prüfung der Gewährung und die fachliche Behandlung eines fehlenden Werts gehören zur aufrufenden Mechanik. Die Anforderung an GR02, bereits auf Gesamtstufe 1 einen Wert zu liefern, gehört zur Prüfung dieser Regeldefinition gemäß LP9.

## Prüfung vor der Auswertung gemäß [Q177](basic-stats.md#q177--gültige-stufenprogressionen)

Die gemeinsame Prüfung gemäß [LP10–LP15](basic-stats.md) gilt für Kompendium und Homebrew. Sie prüft insbesondere die streng aufsteigenden Stufengrenzen in der gelieferten Reihenfolge. Die Mechanics erhalten die geprüfte Progression. Für `resolveProgression` entfällt eine Sortierung bei jedem Aufruf.
