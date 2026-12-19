# LA-K · Vom Quellbestand zum aufgelösten Eintrag

**Lieferumfang · Q135.** LA-K ist abgenommen, wenn K6–K10 belegen, welche Fassung eines Eintrags Miras Regelkontext liefert und welche Zugriffe ausgeschlossen sind. Der Abschnitt endet am lesenden Backend-Port. Erst [LA1](../character-sheet/README.md) verbindet ihn mit Charakterdokument und HTTP-Antwort.

| ID | Schritt | Vertrag und Grenze |
|---|---|---|
| K1 | [Quellen und Paketbau](sources.md) | Aus synthetischen Quelldateien und Manifest entsteht ein reproduzierbares Paket. Nur der Builder kennt die Pfadstruktur. |
| K2 | [Eintragsschemas](schema.md) | Struktur und Verweisfelder synchron prüfen. [Fachliche Eintragstypen](entries.md) wachsen mit den benötigten Beispielen. |
| K3 | [Datenbank und Import](../persistence/README.md) | In einer leeren Datenbank migrieren, das Artefakt transaktional installieren und die abgeleiteten Verweise sichern. |
| K4 | [Regelkontext](../persistence/rule-context.md) | Für den Seed genau einen Stand je verwendeter Sammlung wählen. Zieltyp und Verfügbarkeit im gewählten Bestand prüfen. |
| K5 | [Regelsatz](../mechanics/README.md) | Nach der Auflösung stehen typisierte Parameter bereit. Die Auswertung durch die [Mechanics](../mechanics/mechanics.md) beginnt für die Übersicht in LA1. |

[ADR 0005](../../docs/adr/0005-compendium.md) begründet die Trennung von redaktionellem Inhalt und ausführbaren Regeln. [Prüffälle](testing.md) und die gemeinsamen Kriterien CT16 und CT19 gelten in LA-K für die vorhandenen Paket- und Datenbankgrenzen. Die späteren Prüfungen von Charakterdaten, Vue und Navigation setzen LA-K voraus.

## Q135 · CP16 – Technische Kompendium-Grundlage vor LA1

**LA0** ist die vorbereitende Taskgruppe innerhalb von LA-K. Sie richtet den [Workspace](../../docs/adr/0003-workspace.md), die Backend-Grenzen und die lokalen [Rollen DB17–DB21](../../docs/adr/0002-database-roles.md) ein. Paketbau und Datenbankaufbau lassen sich bis zum Import getrennt prüfen. Die Initialmigration gemäß Q72 beginnt auf leerer Datenbank. Die Abnahme braucht weder HTTP noch einen lauffähigen W03-Pfad.

| ID | Ergebnis in LA-K |
|---|---|
| Q135-CI1 | Technisch geprüfte Paketgrenzen und Eintragsschemas für die in K6–K10 benötigten Typen gemäß Q134.1–Q134.4. |
| Q135-CI2 | Der Builder prüft Quellen und Manifest, erzeugt IDs und Inhalts-Hashes und liefert ein reproduzierbares JSON-Regelpaket. Die Prüfsumme gilt für das gesamte Artefakt. |
| Q135-CI3 | Drizzle legt die benötigten Tabellen, Zuordnungen und Rechte der drei Schemas gemäß Q132–Q134 an. |
| Q135-CI4 | Der Backend-Importer installiert das Paket transaktional. Erneuter Import desselben Artefakts lässt den Bestand unverändert. Abweichende Inhalte unter derselben installierten Version werden abgewiesen. |
| Q135-CI5 | Die Adapter extrahieren und prüfen Verweise und lösen sie im gewählten Paketstand über den Port auf. |
| Q135-CI6 | Der Seed verknüpft Miras eigenen Regelkontext mit dem importierten Paket. Der Leseweg ist unabhängig vom Frontend prüfbar. |
| Q135-CI7 | Ein minimaler synthetischer Bestand deckt die Prüffälle ab und wächst mit den fachlichen Abschnitten. |

**Mindestbestand für Q135-CI7.** Eine synthetische Sammlung enthält einen Standardregelsatz mit mindestens einem typisierten Grundregelverweis und Moonbeam. Zwei Teststände derselben Sammlung liefern unter derselben Zauber-ID unterscheidbare Inhalte. Der Seed richtet Miras Kontext und für K8 einen zweiten isolierten Testkontext ein. Beide besitzen je eine eigene Schilddefinition gemäß [HB1](../homebrew/README.md). Bereits am Port sind die gewählte Fassung, die aufgelösten Regelparameter und die Herkunft erkennbar. Ein Figurendatensatz, ein Inventarexemplar und die Auswertung der Regeln folgen erst in LA1.

Der lokale Ablauf umfasst Build, Migration, Paketimport, Seed und Leseprüfung. Das Backend liest die installierten Einträge aus PostgreSQL. Ein separater Bestand in BFF-Dateien entfällt. Der vollständige Regelbestand, Kompendiumsoberfläche, Homebrew-Editor, Kampagnenverwaltung, interaktive Paketwechsel, Regelmigrationen und automatisierte Auslieferung bleiben außerhalb von F01.

## Q66 · Speicherung lokaler Regeldefinitionen

- **RD1** Die synthetischen Quellen im Kompendium pflegen und über den Builder als JSON-Regelpaket erzeugen.
- **RD2** Definitionen fachlich gruppieren, etwa nach Klassen, Spezies, Zaubern und Gegenständen.
- **RD3** Definitionen beim Build und Import validieren.
- **RD4** Alle Referenzen automatisiert in Tests prüfen.
- **RD5** PostgreSQL speichert Charakterdaten einschließlich referenzierter Regel-IDs.
- **RD6** Den importierten Bestand über den PostgreSQL-Adapter des fachlichen Ports gemäß Q132 bereitstellen.

## Abnahme am Backend-Port

| ID | Ausgangslage | Erwartung gemäß CT16 und CT19 |
|---|---|---|
| K6 | Dieselben synthetischen Quellen zweimal bauen. | IDs, Inhalts-Hashes und Artefaktprüfsumme stimmen überein. |
| K7 | Leere Datenbank migrieren, Paket importieren, Seed laden und Import und Seed wiederholen. | Keine doppelten Einträge oder Zuordnungen. Ein Fehler während des Imports hinterlässt keinen Teilbestand. Der Laufzeitprozess kann keine Pakete verändern. |
| K8 | Zwei Testkontexte wählen verschiedene Paketstände derselben Sammlung. Ihre eigenen Schilde verweisen auf dieselbe Zauber-ID. | Jeder Kontext erhält seine Fassung von Moonbeam. Die Installation eines weiteren Standes ändert keine Auswahl und keine Homebrew-Revision. |
| K9 | Ein erforderliches Ziel fehlt im gewählten Stand, hat den falschen Typ oder gehört zu fremdem Homebrew. | Die Auflösung scheitert. Es gibt keinen Rückgriff auf eine andere Version. Für reine Herkunftsangaben gilt Q205. |
| K10 | Erlaubte und verbotene Importpfade prüfen. | Der Builder und die zuständigen Backend-Adapter können das Schemapaket verwenden. Das Backend kann den Builder nicht importieren. Die weiteren Grenzen aus Q134.3 gelten mit Einführung der beteiligten Pakete. |

Die [gemeinsamen Kriterien](../character-sheet/testing.md) bleiben für den Ausbau maßgeblich. K6–K10 ordnen die bereits vereinbarten Nachweise der technischen Grundlage zu.

## CP14 · Liefergrenzen für Versionierung

| ID | Zeitpunkt | Umfang |
|---|---|---|
| CP14a | LA-K | Stabile IDs mit Edition, explizites Manifest, reproduzierbares Artefakt, Inhalts-Hashes, Prüfsumme und unveränderliche Installation je Namespace und Version. Der Kontext wählt explizit. Fehlende Ziele führen zum Fehler, ein neuer Import lässt die Auswahl unverändert. |
| CP14b | Bei relevantem Umfang mehrerer Pakete | Identische Eintragsfassungen gemeinsam speichern. [Q134.6](../persistence/README.md) beschreibt das Tabellenmodell. Die fachliche Auflösung bleibt gleich. |
| CP14c | Vor der ersten Fortschreibung eines freigegebenen Bestands | [Q134.9](sources.md) mit Vergleich zum Vorgänger und Freigabeprüfung. Vor einem bedienbaren Paketwechsel zusätzlich Abhängigkeiten, historische Stände, HV6–HV9 und gespeicherte Verweise prüfen. |

K8 verwendet zwei vorab festgelegte Testkontexte. Der Test benötigt keinen Releasekatalog und keine Wechseloperation. CT16 prüft zusätzlich den abgewiesenen Import einer geänderten Datei unter derselben Version, den unveränderten Altbestand und die [Rechtegrenzen](../../docs/adr/0002-database-roles.md).
