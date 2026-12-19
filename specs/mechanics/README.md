# Grundregeln, Regelsätze und Ersetzungen

**Entwurf · Q169–Q173.** Der [Regelkontext](../persistence/rule-context.md) bestimmt die verfügbaren Definitionen und die Auswahl je Mechanik. Die [Mechanics](mechanics.md) verarbeiten deren Parameter. [Effekte](effects.md) tragen zusätzliche Wirkungen aus konkreten Quellen bei. [Prüffälle](testing.md) decken die Auswertung ab.

Für LA-K muss die Auswahl aus den installierten Einträgen auflösbar sein. LA1 benötigt die Regeln für Miras bisherige Übersicht einschließlich ihrer Ausrüstung. Die übrigen Einträge und Berechnungen folgen mit dem jeweiligen [Lieferabschnitt](../character-sheet/README.md).

| ID | Umfang | Prüfgrenze |
|---|---|---|
| GM1 | LA-K wählt den Standardregelsatz explizit und löst dessen benötigte Grundregeln auf. | Zieltyp, Kontext und vollständige Pflichtverweise am Port |
| GM2 | LA1 und weitere Abschnitte führen nur die jeweils genutzten typisierten Parameter und Berechnungen ein. Q173 beschreibt den Ausbau. | Werte, Rechenschritte und Herkunft ohne I/O. Ein abweichender synthetischer Parameter belegt die Auswertbarkeit. |
| GM3 | Später eigene Regelsätze, Austausch einzelner Regeln, Vergleich früherer Erschaffungsstände und erneute Validierung. | Q169, Q207–Q209 und historische Prüffälle bei diesem Ausbau |

Edition, Herkunft, Stufenfolge und getroffene Wahlen bleiben erhalten. Die Berechnung des vorliegenden gültigen Zustands verlangt keine Rekonstruktion früherer Regelpakete. Die nachfolgenden Zielentscheidungen gelten gemäß dieser Staffelung.

## Q169 · Regelsatz mit gezieltem Austausch einzelner Grundregeln

| ID | Begriff | Aufgabe |
|---|---|---|
| Q169-GT1 | Grundregel | Ein eigenständiger Eintrag beschreibt die fachlichen Parameter einer unterstützten allgemeinen Mechanik. |
| Q169-GT2 | Regelsatz | Ein eigenständiger Eintrag bündelt die Grundregeln über typisierte Verweise. |
| Q169-GT3 | Regelkontext | Der Kontext wählt einen Regelsatz und kann für einzelne Mechaniken auf eine andere vollständige Grundregel verweisen. Die Paketstände und der Geltungsbereich für Homebrew bleiben gemäß Q134.10–Q134.12 maßgeblich. |
| Q169-GT4 | Mechanics | Die Mechanics werten die benötigten aufgelösten Regelparameter gemäß Q80 und Q121 aus. |

Das Backend löst den gewählten Regelsatz im aktiven Kontext auf. Für jede benötigte Mechanik gilt der ausdrücklich gewählte Ersatz, andernfalls die im Regelsatz referenzierte Grundregel. Ein Ersatz muss zur Mechanik passen und im Kontext auflösbar sein. Es gibt keine feldweise Zusammenführung. Die Ursprungsdefinitionen bleiben unverändert.

Wählt die Kampagne eine eigene Grundregel für Attributsobergrenzen, bleiben die übrigen Verweise des Regelsatzes erhalten. Die Figur erhält dadurch keinen manuellen Override gemäß R03. Die Auswahl der Paketstände und die Auswahl der Grundregeln erfüllen unterschiedliche Aufgaben. Q173 bestimmt den Umfang der Grundregeln. Q208 regelt die Speicherung der Regelsatzauswahl und Q209 die Speicherung der Ersetzungen.

## Q170 · Grundregel und Regelsatz im Kompendium

| ID | Fachbegriff | Eintragstyp | TypeScript | Beispiel-ID |
|---|---|---|---|---|
| NT1 | Grundregel (`Rule`) | `rule` | `RuleEntry` | `core:rule:ability-score-maximum` |
| NT2 | Regelsatz (`RuleSet`) | `rule-set` | `RuleSetEntry` | `core:rule-set:standard:2024` |

`Rule` bezeichnet im Fachmodell die allgemeine Grundregel gemäß Q169-GT1. `RuleSet` bezeichnet die Zusammenstellung gemäß Q169-GT2. Die Quellpfade der Beispiele lauten `core/rule/ability-score-maximum.json` und `core/rule-set/standard/2024.json`. `RuleContext` (NT3) bleibt die Auswahl im Anwendungskontext gemäß Q169-GT3. Die ausführbare Mechanik bleibt gemäß Q121 in den Mechanics.

## Q207 · Herkunft des gewählten Regelsatzes

Ein Regelkontext wählt genau einen `RuleSetEntry` vom Typ `rule-set`. Für beide Herkunftsarten gelten dieselbe Struktur und die Auflösungsreihenfolge aus Q169.

| ID | Herkunft des Regelsatzes | Zulässige Grundregeln im Regelsatz |
|---|---|---|
| Q207-RK1 | Kompendiumseintrag aus einem ausgewählten Paketstand | Grundregeln der zulässigen Kompendiumspakete gemäß RF2 |
| Q207-RK2 | Homebrew-Eintrag desselben Regelkontexts | Grundregeln der ausgewählten Pakete und eigene Grundregeln desselben Kontexts gemäß HB11–HB13 |

Der Backend-Adapter prüft die Verfügbarkeit des Regelsatzes und seiner erforderlichen Verweise im aktiven Kontext. Unabhängig von der Herkunft kann der Kontext einzelne Grundregeln gemäß Q169 ersetzen. Eine solche Ersetzung ändert den gewählten Regelsatz selbst nicht. Die Mechanics erhalten die aufgelösten Regelparameter. F01 liest die Auswahl. Die Erstellung und Bearbeitung eigener Regelsätze bleibt außerhalb von F01.

## Q171 · Regelsatz und Editionen unabhängig auswählen

Die Edition eines `RuleSetEntry` bestimmt die Variante des Regelsatzes. Sie erzwingt keine einheitliche Edition der Figur. Für Mira gelten die Erschaffungsregeln von 2024 (ED1) und im Beispiel der Regelsatz `core:rule-set:standard:2024` (ED2). Die Halbelfin M01 bleibt ein Eintrag von 2014.

| ID | Zuständigkeit | Maßgebliche Auswahl |
|---|---|---|
| ED3 | Konkrete Fassung eines Eintrags | Aktiver Paketstand der Sammlung |
| ED4 | Editionsvariante eines Eintrags | Referenzierte Definition gemäß Q19 |
| ED5 | Zusammenspiel von Spezies und Hintergrund | `origin.creationRules` der Figur gemäß Q151–Q152 |
| ED6 | Allgemeine Grundregeln | Gewählter Regelsatz mit den Ersetzungen gemäß Q169 |
| ED7 | Verfügbare Inhalte und Regelauswahl | Zuständiger `RuleContext` gemäß Q134.10–Q134.12 |

Eine nach 2014 erschaffene Figur gemäß EK1 kann nach erfolgreicher Kompatibilitätsprüfung in einem Kontext mit ED2 gespielt werden. Der Kontextwechsel lässt `origin.creationRules` und die referenzierten Editionsvarianten unverändert. Fehlt im Zielkontext eine benötigte Definition, greift weiterhin UV5. Die Grenzen EK6–EK8 bleiben bestehen.

## Q173 · Umfang der allgemeinen Grundregeln für F01

Mit der Ergänzung aus Q191 sind für F01 zehn eigenständige Grundregeln als `RuleEntry` vorgesehen. Die Mechanics werten die Parameter der im Regelkontext ausgewählten Einträge aus. Die folgenden Bereiche legen den fachlichen Zuschnitt fest. Die konkreten Felder werden je Regel geklärt.

| ID | Bereich | Einordnung | Gegenstand |
|---|---|---|---|
| GR01 | Attributsobergrenzen | `RuleEntry` | Standard und abweichende Grundwerte je Attribut gemäß Q168.1 |
| GR02 | Übungsbonus | `RuleEntry` | Progression nach Gesamtstufe gemäß Q07 |
| GR03 | Attributsmodifikatoren | Mechanics | Mathematische Berechnung des Modifikators |
| GR04 | Trefferpunkte | `RuleEntry` | Attribut, erste Charakterstufe und Mindestzuwachs gemäß Q182 |
| GR05 | Rüstungsklasse | `RuleEntry` | Formel ohne Rüstung gemäß Q183 |
| GR06 | Initiative | `RuleEntry` | Ein maßgebliches Attribut gemäß Q185 |
| GR07 | Traglast | `RuleEntry` | Maßgebliches Attribut und direkte Faktoren je Größenkategorie gemäß Q186 |
| GR08 | Einstimmung | `RuleEntry` | Feste Grundkapazität vor individuellen Boni gemäß Q187 |
| GR09 | Passive Wahrnehmung | `RuleEntry` | Basiswert und Verweis auf einen `SkillEntry` gemäß Q188 |
| GR10 | Währungen | `RuleEntry` | Münzgewicht, Wert je Münzart und Referenz für die Anzeige gemäß Q189–Q190 |
| GR11 | Gemeinsame Zauberplätze bei Multiclassing | `RuleEntry` | Gemeinsame Zauberplatztabelle nach Zauberwirkerstufe und Zauberplatzgrad gemäß Q191 und Q193. Die Beiträge stammen aus den jeweiligen Klassen oder Unterklassen gemäß Q41. |
| GR12 | Charaktererschaffung | Später | Die Auswertung gespeicherter Herkunftsdaten gemäß Q151–Q152 bleibt in F01 |
| GR13 | Rast | Später | Regeln für die Regeneration im laufenden Spiel |

GR07 präzisiert Q147. Die sechs Größenkategorien und ihre Reihenfolge bleiben im Fachmodell. Die ausgewählte Grundregel liefert die Faktoren für die Traglast. Die Mechanics berechnen die Traglast daraus.

## Auswertung nach Fachgebiet

| ID | Regeln und Beispiele | Sichtbare Ergebnisse |
|---|---|---|
| GR01–GR06, GR09 | [Attribute, Stufen, TP, Rüstung, Initiative und passive Wahrnehmung](basic-stats.md) | [Übersicht](../character-sheet/character-basics.md) und [Fertigkeiten](../character-sheet/skills.md) |
| GR07–GR08, GR10 | [Traglast, Einstimmung und Währungen](inventory.md) | [Inventar](../inventory/README.md) |
| GR11 | [Zauberwirken und Klassenprogression](spellcasting.md) | [Kapazitäten](../resources/README.md) und [Zauber](../spells/README.md) |

Auch wenn mehrere Grundregeln dasselbe Attribut verwenden, entscheidet jede Mechanik über ihre Eingaben. Die [Prüffälle](testing.md) verfolgen die Beiträge bis zum Ergebnis.
