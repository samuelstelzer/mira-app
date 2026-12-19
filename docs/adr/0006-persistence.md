# ADR 0006 · PostgreSQL, Regelkontext und Revisionsgrenzen

**Beschlossen am 19.12.2026 · Zielarchitektur.** Gilt für das neue Modell ab LA-K und LA1. [ADR 0002](0002-database-roles.md) und [ADR 0004](0004-backend.md) regeln Rechte und Migrationen.

## Kontext

Ein Regelpaket wird als Ganzes installiert. Die Figur braucht einen reproduzierbaren Ausschnitt daraus. Erwerbe und Stufen werden gemeinsam gelesen, während Besitz und Notizen später einzeln bearbeitet werden können. Die Grenzen der Speicherung folgen diesen unterschiedlichen Lebenszyklen.

## Entscheidungen

| ID | Entscheidung | Konsequenz |
|---|---|---|
| Q132–Q134 | Eine PostgreSQL-Datenbank je Umgebung mit den Schemas [`compendium`, `homebrew` und `app`](../../specs/persistence/README.md). Ein separater, transaktionaler Import legt unveränderliche Fassungen, Paketzuordnungen und erforderliche Beziehungen an. | Gemeinsame Abfragen und getrennte Rechte bleiben möglich. Der Laufzeitprozess liest das Kompendium. Die Quellpflege bleibt in Git. |
| Q118, Q131, Q134.10–Q134.12 | Der [Regelkontext](../../specs/persistence/rule-context.md) wählt einen Stand je genutzter Sammlung und begrenzt eigene Definitionen. Eine Kopie erhält eine UUID und eigene Revision. | Der Adapter prüft Zieltyp, Kontext und Fassung. Fehlende Pflichtziele sind Fehler. Verwaiste Herkunftsangaben dürfen gemäß Q205 erhalten bleiben. |
| Q169, Q207–Q209 | Genau ein [Regelsatz](../../specs/mechanics/README.md) je eingerichtetem Kontext. Ab GM3 wählt eine Ersetzung eine vollständige Grundregel derselben Mechanik. | Installation und Aktivierung bleiben getrennt. Q209-F lässt den Umgang mit vorhandenen Ersetzungen beim späteren Wechsel offen. |
| Q67, Q71, Q163, Q210–Q212 | Eine Zeile je Figur mit relationaler Identität, Name, persönlichem Kontext und [JSONB-Dokument](../../specs/persistence/character-document.md). Stufen, Antworten und Erwerbe teilen die Dokumentrevision. | Das Backend prüft eingebettete Verweise und doppelte IDs. Das Dokument speichert Eingaben einschließlich historischer Entscheidungen. Abgeleitete Werte entstehen beim Lesen. |
| Q68–Q69, Q89, Q93–Q95 | [Inventareinträge und Notizen](../../specs/persistence/inventory-and-notes.md) sind eigenständige Datensätze. Notizinhalt ist strukturiertes, editorunabhängiges JSON. Laufende Spielwerte erhalten später eine eigene Grenze. | Eine Änderung an einer Notiz erhöht nur deren Revision. Gegenstandsverweise identifizieren Exemplare oder Stapel. Eine Umbenennung lässt die Ziel-ID bestehen. |

## Folgen und Übergang

Die Strukturversion eines Dokuments und die Revision seines Inhalts bleiben getrennt. Änderungen an Struktur und Daten brauchen explizite Migrationen. Eine weitere Normalisierung wird bei einem konkreten Bedarf nach DB1–DB7 geprüft, etwa bei unabhängigen Änderungen oder Abfragen über viele Figuren.

Q72 setzt für die Initialmigration des neuen Modells eine leere Datenbank voraus. Die konkreten Inventarfelder R8-IV und die Ermittlung der Rückverweise R8-NO sind technische Entwürfe. CT16 und CT17 prüfen Speicherung, Referenzen und den [Lesevertrag](0008-character-read.md).
