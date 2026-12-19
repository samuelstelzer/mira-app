# Mira · Spezifikationen

**Planungsstand 19.12.2026 bis Q233.** Die [ADRs](../docs/adr/0001-foundation.md) begründen dauerhafte Entscheidungen. Die Fachspezifikationen halten auch spätere Konzepte fest. Für die Lieferung zählen die folgenden Grenzen, [Q73](../docs/delivery.md) und [Q74](character-sheet/README.md#q74--lieferabschnitte-und-abnahme). Der ausführbare Stand ist [W03](../README.md).

## Referenz-IDs

Jede ID bezeichnet in Specs und ADRs genau einen Gegenstand. Mehrere Dokumente dürfen denselben Gegenstand aus verschiedenen Perspektiven beschreiben. Bei einer Kollision erhält die neue ID ein fachliches Präfix, etwa `F01-US01` für die erste Story des vollständigen Bogens. `US01` bleibt die erste Story von W03. Die Teil-Specs SP01–SP12 und ihre Story-Zuordnungen stehen im [Wegweiser für F01](character-sheet/README.md#q108--wegweiser).

Review-IDs tragen außerhalb des Reviews das Präfix `Review-`. So bleibt etwa AR1 ein Rechenschritt für Attribute. Q-IDs bezeichnen die Entscheidungen aus der F01-Planung vom Dezember 2026 (SRC-PLAN). Die Herkunft für SP01–SP12 ist im [F01-Wegweiser](character-sheet/README.md) gebündelt.

## Architektur, Grundlagen und Features

**KAT1** legt Zuständigkeiten und Grenzen fest. **KAT2** umfasst den kleinsten unabhängig prüfbaren technischen oder fachlichen Vertrag. **KAT3** liefert die konkrete Anwendung einschließlich der dafür nötigen Spalten, Regeln und Tests. Erst der jeweilige Anwendungsfall bestimmt, wie weit die Grundlage implementiert wird.

| ID | KAT1 · Entscheidung | KAT2 · Erste Grundlage | KAT3 · Anwendung und späterer Ausbau |
|---|---|---|---|
| ARC | [Workspace](../docs/adr/0003-workspace.md), [Backend](../docs/adr/0004-backend.md), [Frontend](../docs/adr/0008-character-read.md) und Rollen | LA0 mit Paketgrenzen, ab LA-K Migrationen und Rollenprüfung | HTTP-Operation, Adapter und Anzeige mit dem jeweiligen Feature |
| GM | [Game Mechanics](mechanics/README.md) mit Creature- und Character-Mechanics | Ab LA1 reine Berechnung aus typisierten Eingaben mit Wert, Rechenschritten und Herkunft | W1–W4 zuerst, danach z. B. Traglast mit LA6, Gradkosten mit LA8 |
| CP | [Kompendium und Regelbau](compendium/README.md), Schema und Builder getrennt | LA-K mit kleinem Paket, Manifest, Import und Auflösung | Eintragstypen mit dem ersten Verbraucher, Freigabevergleich später |
| HB | [Homebrew](homebrew/README.md) im gewählten Kontext | Synthetische eigene Definition mit UUID, Revision und typisiertem Verweis | Stiefel in LA1, später eigene Definitionen anlegen, kopieren und bearbeiten |
| MED | [Medienmanagement](media/README.md) mit optionalen IDs | Lokale synthetische Bildzuordnung und fehlendes Bild | Porträt in LA1, Beziehungen in LA10, eigener Medienendpunkt im BFF erst bei Bedarf |
| PDB | [Persistenz](persistence/README.md) je Fachgebiet | LA-K mit leeren Schemas als Ausgangspunkt, Paket- und Kontextdaten, Port | LA1 speichert Figur und benötigte Exemplare, LA11 Notizen. Schreiboperationen folgen separat. |

[Produktziele](../docs/product.md) bleiben von den Modulnamen unabhängig. F01 verwendet die Leseoperationen von [Inventar](inventory/README.md), [Zaubern](spells/README.md), [Ressourcen](resources/README.md) und [Notizen](notes/README.md). Die jeweiligen Fachregeln gelten auch für spätere Features. F02 bleibt der Session-Modus, F03 der Initiative-Tracker.

Als Vorschlag für spätere Features stehen **F04** für Charakterbearbeitung, **F05** für Inventar- und Lagerverwaltung, **F06** für Zauberauswahl und Vorbereitung, **F07** für Ressourcenkonfiguration, **F08** für Stufenaufstieg und **F09** für Notizbearbeitung. Die Reihenfolge ist offen.

## Liefergrenzen

| ID | Ergebnis | Wann ist der Abschnitt prüfbar? |
|---|---|---|
| W01–W02 | [Lokaler Aufbau](../README.md#lokales-setup) | Werkzeuge, leere Datenbank und getrennte Rollen lassen sich reproduzieren. |
| W03–W04 | [Lesender Prototyp](2026-12-14_W03_character-play-view.md) | Referenz für Darstellung, Werte und Fehlerfälle. |
| LA0 | [Technischer Einstieg](../docs/adr/0004-backend.md) | Workspace und Backend-Grenzen lassen sich ohne W03-Vertrag prüfen. |
| LA-K | [Synthetisches Regelpaket auflösen](compendium/README.md) | Vom reproduzierbaren Build über den wiederholbaren Import bis zu Miras Regelkontext am Backend-Port. Q135-CI1–Q135-CI7 benötigen keine neue Oberfläche. |
| LA1 | [Berechnete Übersicht](character-sheet/character-basics.md) | Erster sichtbarer Ausbau. Der neue Vertrag liefert Eingaben. Mira erreicht Stufe 5, 42 maximale TP, RK 16, Initiative +3 und 35 Fuß. Die Seeds E1–E3 unterscheiden sich jeweils in einer Grundlage. |
| LA2–LA11 | [Vollständiger lesender Bogen F01](character-sheet/README.md) | Spielerinnen können Werte erklären, Ausrüstung, Zauber und Angriffe vergleichen und von der Fährglocken-Notiz zu Oda und zurück navigieren. |
| LA12 | [Gesamtabnahme](character-sheet/testing.md) | Alle 14 Bereiche, 12 Nutzerziele und acht Ansichten greifen zusammen. Die sichtbaren Referenzwerte bleiben erhalten. |

## Gemeinsame Grundlagen

Die folgenden Verträge werden mit den jeweiligen Lieferabschnitten geprüft. Sie bilden keine zusätzlichen Lieferphasen.

| ID | Frage | Maßgebliche Spezifikation |
|---|---|---|
| SPG1 | Wie entstehen stabile Definitionen und Paketstände? | [Kompendiumsquellen und Builder](compendium/sources.md) |
| SPG2 | Welche Struktur ist zulässig und wie werden Verweise erkannt? | [TypeBox-Schemas](compendium/schema.md) und [Eintragstypen](compendium/entries.md) |
| SPG3 | Welche Fassung gilt für Mira? | [Regelkontext](persistence/rule-context.md) und [Grundregeln](mechanics/README.md) |
| SPG4 | Was wird gespeichert und unabhängig versioniert? | [PostgreSQL-Schemas](persistence/README.md), [Charakterdokument](persistence/character-document.md), [Inventar und Notizen](persistence/inventory-and-notes.md) |
| SPG5 | Wie entstehen Werte und ihre Erklärungen? | [Mechanics](mechanics/mechanics.md) und [Effekte](mechanics/effects.md) |
| SPG6 | Was erhalten Browser und Vue-Komponenten? | [HTTP-Vertrag](character-sheet/api.md), [Medien](media/README.md) und [Frontend-Module](character-sheet/frontend.md) |

**Beispiel W4.** In W03 liefert der BFF 35 Fuß. LA-K prüft die Auflösung von Definitionen. Ab LA1 verwendet der Bogen 30 Fuß Basisbewegung und das angelegte Exemplar der Stiefel der Mondwacht. Die eigene Definition der Stiefel gehört zum Homebrew-Bestand. Der Regelkern weist den Bonus von 5 Fuß samt Quelle aus. Im isolierten Fall E1 bleiben ohne angelegte Stiefel 30 Fuß. LA6 ergänzt die Inventaransicht, LA7 weitere Ausrüstungswirkungen.

## Abgrenzung und offene Fachfragen

- **R8** [Inventarfelder R8-IV und Rückverweise R8-NO](persistence/inventory-and-notes.md) sowie der [Quellenpfad Q226](persistence/character-document.md) sind technische Entwürfe.
- **[CT23](character-sheet/testing.md)** Die [mobile Navigation Q58](character-sheet/navigation.md) ist vorläufig. Alle acht Ansichten müssen erreichbar sein. Beim Zurückgehen bleibt der Kontext erhalten.
- **[Q209-F](persistence/rule-context.md)** Die Behandlung vorhandener Ersetzungen bei einem späteren Wechsel des Regelsatzes bleibt offen. F01 ist lesend.
- **X1–X3** Laufender Spielstand, Bearbeitung, eigene Konten und private Daten folgen separat. Die Referenzfigur und alle Prüffälle sind synthetisch.
