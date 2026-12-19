# Regelkontext, Paketauswahl und Homebrew

[Speichergrenzen](README.md) · [Grundregeln](../mechanics/README.md) · [Prüffälle](testing.md)

Der Seed richtet zuerst den Kontext mit Paketauswahl und Regelsatz ein. In LA-K prüft der Port diese Auswahl für Mira. In LA1 verbindet die [Charakterzeile](character-document.md) die Figur mit ihrem Kontext. Die Regeln für Kampagnen und spätere Wechsel beschreiben die Zielarchitektur. F01 liest den bestehenden Stand.

**Q209-F · Offen.** Vor einem bedienbaren Regelsatzwechsel klären, wie vorhandene Ersetzungen beim Wechsel behandelt werden.

## Q134.12 · Eigenständiger Regelkontext in F01

Bereits in F01 besitzt die unabhängige Figur Mira einen eigenen `RuleContext`. Der Seed legt den Kontext und die Auswahl des lokalen Paketstands an. Das Charakterdokument enthält kein zusätzliches Feld `ruleSources`.

| ID | Ort | Aufgabe |
|---|---|---|
| Q134.12-RK1 | `app.rule_contexts` | Identität und Änderungsstand des Regelkontexts mit `id`, `revision`, `created_at` und `updated_at`. |
| Q134.12-RK2 | `app.rule_context_packages` | Ordnet dem Kontext über `rule_context_id` und den Paketschlüssel `(namespace, version)` gemäß Q118 genau einen Paketstand je verwendeter Sammlung zu. Zwei Versionen derselben Sammlung im selben Kontext sind unzulässig. |
| Q134.12-RK3 | `homebrew.entries.rule_context_id` | Verbindet jede eigene Definition mit genau einem Regelkontext gemäß Q134.11. |
| Q134.12-RK4 | `app.rule_context_rule_sets` | Ordnet dem vollständig eingerichteten Kontext genau einen Regelsatz gemäß Q208 zu. |
| Q134.12-RK5 | `app.rule_context_rule_replacements` | Ab GM3 je Kontext und ersetzter Mechanik genau eine Grundregel gemäß Q209. |
| Q134.12-RK6 | `app.characters.rule_context_id` | Ab LA1 erhält jede Figur genau einen persönlichen Regelkontext gemäß Q210 zu. |

Das Backend ermittelt für den Abruf den zuständigen Kontext, löst die ausgewählten Paketstände auf und berücksichtigt nur die dort verfügbaren Homebrew-Definitionen. Die Mechanics erhalten weiterhin die fachlichen Eingaben gemäß Q80. Später wird der aktive Kontext eines Kampagnenmitglieds über die Kampagne ermittelt. Es gibt keine zweite aktive Paketauswahl an der Figur. LA-K stellt den Paketstand gemäß Q135 über den Import bereit.

**RK2a · Umsetzung in LA-K** Der zusammengesetzte Fremdschlüssel verweist direkt auf `compendium.packages`. Eine zusätzliche `package_id` entfällt. Der Primärschlüssel aus Kontext und Namensraum schließt konkurrierende Versionen aus. RK4 verwendet bis GM3 ausschließlich die verpflichtende `compendium_entry_id`. Der Seed prüft die Auflösung einschließlich GR01 vor dem Commit.

## Q210 · Persönlicher Regelkontext einer Figur

`app.characters.rule_context_id` ist ein Fremdschlüssel vom Typ `uuid` auf `app.rule_contexts.id`. `NOT NULL` verlangt für jede Figur einen persönlichen Regelkontext. `UNIQUE` verhindert, dass zwei Figuren denselben persönlichen Kontext verwenden. Die Zuordnung gehört zur relationalen Charakteridentität PS-D1.

In F01 legt der Seed zuerst Miras eigenen Regelkontext mit Paketstand und Regelsatz an. Er verknüpft die Figur anschließend über `rule_context_id`. Für die unabhängige Figur ist dieser Kontext aktiv. Der Abruf ermittelt darüber die Regeldefinitionen und den zulässigen Homebrew-Bestand.

Bei einer späteren Kampagnenmitgliedschaft bleibt der persönliche Kontext erhalten. Für die Dauer der Mitgliedschaft ist gemäß UV2 ausschließlich der Regelkontext der Kampagne aktiv. Die Übernahme eigener Definitionen bei Beitritt oder Austritt bleibt offen. F01 benötigt keine Kampagnenzuordnung.

## Q118 · Versionsbezug je Regelsammlung

Der aktive Regelkontext wählt über `app.rule_context_packages` gemäß Q134.12 je verwendeter Sammlung genau einen Stand aus. Jeder Paketstand ist durch `namespace` und `version` fachlich eindeutig. Die Einträge dieses Stands werden über ihre vollständige ID gemäß Q124 referenziert. Für F01 ist Mira eine unabhängige Figur mit eigener Auswahl. Q134.10 regelt die Zuständigkeit bei Kampagnenmitgliedschaft.

- **VR1** Die Paketversion ist unabhängig von der Regeledition und dem Inhalts-Hash eines einzelnen Eintrags. Ein Paketstand kann Varianten von 2014 und 2024 gemeinsam enthalten.
- **VR2** Bereits verwendete Paketstände müssen weiter auflösbar bleiben. Ein neuer Stand ändert die Auswahl bestehender Figuren nicht automatisch. Ein fehlender Stand darf nicht stillschweigend durch einen anderen ersetzt werden.
- **VR3** Eigene Definitionen aus PostgreSQL behalten ihre eigenständige Revision gemäß Q93. Ihre Herkunft ergibt sich nicht allein aus dem lesbaren Schlüssel. Eine kopierte Vorlage bleibt gemäß Q95 unabhängig.

Für IK7 zählt der für die Figur ausgewählte Datenbestand. Dieselbe ID kann in aufeinanderfolgenden Versionen einer Sammlung dieselbe Definition bezeichnen. Innerhalb des aufgelösten Bestands muss sie eindeutig sein.

F01 verwendet gemäß Q66 und Q135 ein importiertes synthetisches Paket. Die Stiefel der Mondwacht sind gemäß GE2 eine eigene Definition. Für sie ist keine zusätzliche Paketversion erforderlich. Der Import unterstützt mehrere Stände. Interaktive Paketverwaltung und Regelmigrationen folgen später.

[Homebrew](../homebrew/README.md) legt die Herkunft und Auflösung eigener Definitionen gemäß Q131 und Q134.11 fest.

## Liefergrenze für Regelsätze

LA-K speichert eine eindeutige Auswahl je Seed-Kontext. Q208 beschreibt auch die spätere Auswahl eigener Regelsätze. Die zusätzlichen Zuordnungen für Homebrew-Regelsätze und Q209 folgen mit [GM3](../mechanics/README.md). Q134.10 trennt die Auswahl schon im ersten Import vom Installationsvorgang.

## Q208 · Eigene Zuordnung für den gewählten Regelsatz

`app.rule_context_rule_sets` speichert die Auswahl eines Regelsatzes für einen Regelkontext. Die Zuordnung verwendet das Spaltenpaar aus Q119 mit dem Zieltyp `rule-set` gemäß NT2.

| ID | Spalte | PostgreSQL-Typ | Bedingung |
|---|---|---|---|
| Q208-RK1 | `rule_context_id` | `uuid` | Primärschlüssel und Fremdschlüssel auf `app.rule_contexts` |
| Q208-RK2 | `compendium_entry_id` | `text` | Optionaler Fremdschlüssel auf `compendium.entry_identities` |
| Q208-RK3 | `homebrew_entry_id` | `uuid` | Optionaler Fremdschlüssel auf `homebrew.entries` |

Der Primärschlüssel erlaubt höchstens eine Zuordnung je Kontext. Für jede vorhandene Zeile erzwingt `CHECK ((compendium_entry_id IS NOT NULL) <> (homebrew_entry_id IS NOT NULL))` genau eine Herkunft. Die Anwendung verlangt für einen vollständig eingerichteten Kontext genau eine Zuordnung. Der Backend-Adapter prüft Zieltyp und Verfügbarkeit gemäß Q207. Eine Homebrew-Definition muss zu diesem Kontext gehören.

Beim Einrichten entstehen zuerst der Kontext, dann die Paketzuordnungen und gegebenenfalls eigene Definitionen, zuletzt die Regelsatzauswahl. Der F01-Seed prüft vor Abschluss, dass der gewählte Regelsatz auflösbar ist. Eine spätere Änderung der Auswahl aktualisiert die Zuordnung und den Änderungsstand des Regelkontexts in derselben Transaktion. F01 bleibt lesend.

## Q209 · Ersetzungen einzelner Grundregeln je Regelkontext

In `app.rule_context_rule_replacements` steht je ausdrücklich ersetzter Mechanik eine Zeile. Der zusammengesetzte Primärschlüssel `(rule_context_id, mechanic)` erlaubt höchstens eine Ersetzung derselben Mechanik je Kontext.

| ID | Spalte | PostgreSQL-Typ | Bedingung |
|---|---|---|---|
| Q209-RK1 | `rule_context_id` | `uuid` | Fremdschlüssel auf `app.rule_contexts` |
| Q209-RK2 | `mechanic` | `text` | Fachlicher Schlüssel der zu ersetzenden Mechanik, etwa `attunement` |
| Q209-RK3 | `compendium_entry_id` | `text` | Optionaler Fremdschlüssel auf `compendium.entry_identities` |
| Q209-RK4 | `homebrew_entry_id` | `uuid` | Optionaler Fremdschlüssel auf `homebrew.entries` |

Wie bei Q208 erzwingt `CHECK ((compendium_entry_id IS NOT NULL) <> (homebrew_entry_id IS NOT NULL))` genau eine Herkunft. Der Backend-Adapter prüft die Verfügbarkeit gemäß RF5–RF6, den Eintragstyp `rule` und die Übereinstimmung von `data.mechanic` mit der zu ersetzenden Mechanik. Eine eigene Grundregel muss zum selben Kontext gehören.

Fehlt für eine Mechanik die Zeile, gilt der Verweis des gewählten Regelsatzes. Eine vorhandene, ungültige Zeile führt zum Validierungsfehler. Bei einer gültigen Zeile übergibt der Adapter die vollständigen Parameter der Ersatzregel an die Mechanics. Ein Kontext mit einer eigenen Traglastregel und fünf Einstimmungsplätzen hat beispielsweise je eine Zeile für `carryingCapacity` und `attunement`. Die Kapazität 5 steht in der referenzierten Grundregel. Der gewählte Regelsatz und die Grundregeln bleiben unverändert.

## Q134.10 · CP14 – Zuständigkeit für den Regelkontext

- **UV1** Unabhängige Figuren verwalten ihre eigenen Paketstände.
- **UV2** Für Figuren in einer Kampagne gilt die Paketauswahl der Kampagne.
- **UV3** Kampagnenmitglieder können einzelne Paketstände nicht individuell überschreiben.
- **UV4** Der DM entscheidet über Paketwechsel der Kampagne.
- **UV5** Vor einem Beitritt oder Austritt ist die Kompatibilität mit dem Zielkontext zu prüfen.
- **UV6** Neue Paketstände werden nur ausdrücklich aktiviert. Eine Installation allein ändert keine Auswahl.
- **UV7** Vor der Übernahme prüft die Anwendung alle betroffenen Figuren und Homebrew-Definitionen einschließlich ihrer Abhängigkeiten gemäß HV6.
- **UV8** Bei einer Inkompatibilität bleibt die bisherige Auswahl für alle Betroffenen bestehen. Teilwechsel sind ausgeschlossen.

Beim Beitritt zur Mondwacht gilt für Mira nach erfolgreicher Prüfung deren Paketstand. Fehlt im Zielstand ein benötigter Zauber, darf die Anwendung den Beitritt nicht mit einer ungültigen Referenz abschließen. Q134.12 regelt die Persistierung des Regelkontexts. Die Übernahme eigener Definitionen beim Beitritt oder Austritt bleibt offen. F01 bleibt lesend und enthält keine Kampagnenverwaltung.
