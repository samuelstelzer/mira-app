# Regelkontext, Paketauswahl und Homebrew

[Speichergrenzen](README.md) · [Grundregeln](../rules/README.md) · [Prüffälle](testing.md)

Der Seed richtet zuerst den Kontext mit Paketauswahl und Regelsatz ein. In LA-K prüft der Port diese Auswahl für Mira. In LA1 verbindet die [Charakterzeile](character-document.md) die Figur mit ihrem Kontext. Die Regeln für Kampagnen und spätere Wechsel beschreiben die Zielarchitektur. F01 liest den bestehenden Stand.

**Q209-F · Offen.** Vor einem bedienbaren Regelsatzwechsel klären, wie vorhandene Ersetzungen beim Wechsel behandelt werden.

## Q134.12 · Eigenständiger Regelkontext in F01

Bereits in F01 besitzt die unabhängige Figur Mira einen eigenen `RuleContext`. Der Seed legt den Kontext und die Auswahl des lokalen Paketstands an. Das Charakterdokument enthält kein zusätzliches Feld `ruleSources`.

| ID | Ort | Aufgabe |
|---|---|---|
| Q134.12-RK1 | `app.rule_contexts` | Identität und Änderungsstand des Regelkontexts mit `id`, `revision`, `created_at` und `updated_at`. |
| Q134.12-RK2 | `app.rule_context_packages` | Ordnet dem Kontext über `rule_context_id` und `package_id` genau einen Paketstand je verwendeter Sammlung zu. Zwei Versionen derselben Sammlung im selben Kontext sind unzulässig. |
| Q134.12-RK3 | `homebrew.entries.rule_context_id` | Verbindet jede eigene Definition mit genau einem Regelkontext gemäß Q134.11. |
| Q134.12-RK4 | `app.rule_context_rule_sets` | Ordnet dem vollständig eingerichteten Kontext genau einen Regelsatz gemäß Q208 zu. |
| Q134.12-RK5 | `app.rule_context_rule_replacements` | Verweist je Kontext und ersetzter Mechanik auf genau eine Grundregel gemäß Q209. |
| Q134.12-RK6 | `app.characters.rule_context_id` | Ordnet jeder Figur genau einen persönlichen Regelkontext gemäß Q210 zu. |

Das Backend ermittelt für den Abruf den zuständigen Kontext, löst die ausgewählten Paketstände auf und berücksichtigt nur die dort verfügbaren Homebrew-Definitionen. Die Mechanics erhalten weiterhin die fachlichen Eingaben gemäß Q80. Später wird der aktive Kontext eines Kampagnenmitglieds über die Kampagne ermittelt. Es gibt keine zweite aktive Paketauswahl an der Figur. LA-K stellt den Paketstand gemäß Q135 über den Import bereit.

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

## Q131 · CP10 – Dynamisches Homebrew

**Homebrew**

Homebrew umfasst eigene Regeldefinitionen, die in der Anwendung entstehen und in PostgreSQL gepflegt werden.

- **HB9** Für Homebrew ist keine eigene Sammlung wie `mondwacht` vorgesehen. Weitere redaktionell gepflegte Sammlungen bleiben möglich.
- **HB10** Jede Homebrew-Definition erhält eine eigene UUID gemäß IR5.
- **HB11** Homebrew darf auf Einträge der ausgewählten Regelpakete verweisen.
- **HB12** Homebrew darf auf andere Homebrew-Definitionen desselben Kontexts verweisen.
- **HB13** Das Kompendium bleibt unabhängig von Homebrew. Seine Regelpakete müssen sich ohne Zugriff auf Anwendungsdaten prüfen und auflösen lassen.
- **HB14** Beide Herkunftsarten verwenden kompatible fachliche Datenstrukturen. Die Mechanics werten unterstützte Wirkungen unabhängig von der Herkunft aus.
- **HB15** F01 bleibt lesend. Eigene Klassen, ein Homebrew-Editor und weitere bisher ausgeschlossene Inhalte bleiben außerhalb des Umfangs.

Beim Schild des Mondes dokumentiert `sourceDefinitionId` gemäß Q95 die ursprüngliche Vorlage. Der Verweis auf Moonbeam ist dagegen für den Zauber erforderlich. Der Schild kann ohne Nachladen der Vorlage ausgewertet werden. Q131 legt weder ein gemeinsames Tabellenschema noch den Speicherort der allgemeinen Regelpakete zur Laufzeit fest.

## Q134.11 · Kontextgebundenes Homebrew

**Regelkontext (`RuleContext`)**

Ein Regelkontext bestimmt die verfügbaren Paketstände und eigenen Definitionen sowie den gewählten Regelsatz und den gezielten Austausch einzelner Grundregeln gemäß Q169.

Eine Homebrew-Definition gehört genau einer Kampagne oder einer unabhängigen Figur. Die Wiederverwendung in einem anderen Kontext erfolgt durch eine ausdrückliche Kopie mit neuer UUID. Alle erforderlichen Referenzen müssen im Zielkontext auflösbar sein. Wie abhängige Homebrew-Definitionen übernommen werden, bleibt offen.

- **HV1** Jede Homebrew-Definition besitzt eine eigene UUID und fortlaufende Revision.
- **HV2** Eine Homebrew-Definition wählt keine eigene aktive Paketversion.
- **HV3** Der zugehörige Regelkontext bestimmt die Auflösung von Kompendiumsverweisen.
- **HV4** Eine Vorlage wird einmalig kopiert. Die eigene Definition bleibt unabhängig von späteren Änderungen der Vorlage.
- **HV5** Die Herkunftsreferenz dokumentiert die konkrete Fassung der Vorlage. Bei einer Kompendiumsvorlage identifizieren Eintrags-ID und Inhalts-Hash diese Fassung gemäß CH8.
- **HV6** Vor einem Wechsel der aktiven Paketstände sind alle erforderlichen Homebrew-Verweise einschließlich indirekter Abhängigkeiten zu prüfen.
- **HV7** Ungelöste Inkompatibilitäten blockieren den Wechsel. Der bisherige Stand bleibt aktiv.
- **HV8** Technische Schemamigrationen und fachliche Regelupdates werden getrennt behandelt.
- **HV9** Ein kompatibler Paketwechsel verändert die Revision einer Homebrew-Definition nicht.

Beispiel für die spätere Aktualisierung der Mondwacht. Fehlt Moonbeam im Zielstand, blockiert der aktive Verweis des Schilds den Wechsel. Fehlt nur die ursprüngliche Schildvorlage, darf die Herkunftsangabe gemäß Q95 verwaisen. Für F01 bleibt Q118 mit lokalem Paketstand maßgeblich. Eine Kampagnenverwaltung und Kopier- oder Aktualisierungsdialoge gehören nicht zu F01.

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
