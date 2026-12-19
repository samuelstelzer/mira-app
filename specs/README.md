# Mira · Spezifikationen

**Stand 19.12.2026 · Planung bis Q233.** Die [ADRs](../docs/adr/0001-foundation.md) halten die Architekturentscheidungen fest. Die Spezifikationen beschreiben die beobachtbaren Ergebnisse und ihre geplante Abnahme. [Der Entwicklungsplan](../docs/delivery.md) legt die Reihenfolge fest. LA-K und F01 sind Entwürfe.

## Referenz-IDs

Jede ID bezeichnet in Specs und ADRs genau einen Gegenstand. Mehrere Dokumente dürfen denselben Gegenstand aus verschiedenen Perspektiven beschreiben. Bei einer Kollision erhält die neue ID ein fachliches Präfix, etwa `F01-US01` für die erste Story des vollständigen Bogens. `US01` bleibt die erste Story von W03. Die Teil-Specs SP01–SP12 und ihre Story-Zuordnungen stehen im [Wegweiser für F01](character-sheet/README.md#q108--wegweiser).

Quellenangaben im Vorspann verwenden für dieselbe Quelle dieselbe ID. Bei mehrdeutigen Verweisen außerhalb der Specs und ADRs steht das Dokument vor der ID, etwa `QA/Q10` für den Browserlauf der [Prüfmatrix](../instructions/quality.md). `Q10` bezeichnet die [Standardzuordnung der Fertigkeiten](character-sheet/skills.md).

## Liefergrenzen

| ID | Ergebnis | Wann ist der Abschnitt prüfbar? |
|---|---|---|
| W01–W02 | [Lokaler Aufbau](../README.md#lokales-setup) | Werkzeuge, leere Datenbank und getrennte Rollen lassen sich reproduzieren. |
| W03–W04 | [Lesender Prototyp](2026-12-14_W03_character-play-view.md) | Der Browser zeigt Miras gespeicherte Gesamtwerte über den Python-BFF. W03 bleibt Vergleichsbasis für Vertrag, Darstellung und Fehlerfälle. |
| LA-K | [Synthetisches Regelpaket auflösen](compendium/README.md) | Vom reproduzierbaren Build über den wiederholbaren Import bis zu Miras Regelkontext am Backend-Port. Q135-CI1–Q135-CI7 benötigen keine neue Oberfläche. |
| LA1 | [Berechnete Übersicht](character-sheet/character-basics.md) | Erster sichtbarer Ausbau. Der neue Vertrag liefert Eingaben. Mira erreicht Stufe 5, 42 maximale TP, RK 16, Initiative +3 und 35 Fuß. E1–E3 verändern je eine Grundlage. |
| LA2–LA11 | [Vollständiger lesender Bogen F01](character-sheet/README.md) | Spielerinnen können Werte erklären, Ausrüstung, Zauber und Angriffe vergleichen und von der Fährglocken-Notiz zu Oda und zurück navigieren. |
| LA12 | [Gesamtabnahme](character-sheet/testing.md) | Alle 14 Bereiche, 12 Nutzerziele und acht Ansichten greifen zusammen. W03 bleibt als Regression erhalten. |

## Gemeinsame Grundlagen

Die folgenden Verträge werden mit den jeweiligen Lieferabschnitten geprüft. Sie bilden keine zusätzlichen Lieferphasen.

| ID | Frage | Maßgebliche Spezifikation |
|---|---|---|
| SPG1 | Wie entstehen stabile Definitionen und Paketstände? | [Kompendiumsquellen und Builder](compendium/sources.md) |
| SPG2 | Welche Struktur ist zulässig und wie werden Verweise erkannt? | [TypeBox-Schemas](compendium/schema.md) und [Eintragstypen](compendium/entries.md) |
| SPG3 | Welche Fassung gilt für Mira? | [Regelkontext](persistence/rule-context.md) und [Grundregeln](rules/README.md) |
| SPG4 | Was wird gespeichert und unabhängig versioniert? | [PostgreSQL-Schemas](persistence/README.md), [Charakterdokument](persistence/character-document.md), [Inventar und Notizen](persistence/inventory-and-notes.md) |
| SPG5 | Wie entstehen Werte und ihre Erklärungen? | [Mechanics](rules/mechanics.md) und [Effekte](rules/effects.md) |
| SPG6 | Was erhalten Browser und Vue-Komponenten? | [HTTP-Vertrag und Medien](character-sheet/api.md) und [Frontend-Module](character-sheet/frontend.md) |

**Beispiel W4.** In W03 liefert der BFF 35 Fuß. LA-K prüft die Auflösung von Definitionen. Ab LA1 verwendet der Bogen 30 Fuß Basisbewegung und das angelegte Exemplar der Stiefel der Mondwacht. Die eigene Definition der Stiefel gehört zum Homebrew-Bestand. Der Regelkern weist den Bonus von 5 Fuß samt Quelle aus. Im isolierten Fall E1 bleiben ohne angelegte Stiefel 30 Fuß. LA6 ergänzt die Inventaransicht, LA7 weitere Ausrüstungswirkungen.

## Abgrenzung und offene Fachfragen

- **R8** [Inventarfelder R8-IV und Rückverweise R8-NO](persistence/inventory-and-notes.md) sowie der [Quellenpfad Q226](persistence/character-document.md) sind technische Entwürfe.
- **[CT23](character-sheet/testing.md)** Die [mobile Navigation Q58](character-sheet/navigation.md) ist vorläufig. Alle acht Ansichten müssen erreichbar sein. Beim Zurückgehen bleibt der Kontext erhalten.
- **[Q209-F](persistence/rule-context.md)** Die Behandlung vorhandener Ersetzungen bei einem späteren Wechsel des Regelsatzes bleibt offen. F01 ist lesend.
- **X1–X3** Laufender Spielstand, Bearbeitung, eigene Konten und private Daten folgen separat. Die Referenzfigur und alle Prüffälle sind synthetisch.
