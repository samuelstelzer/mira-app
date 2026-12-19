# HB · Eigene Regeldefinitionen

| ID | Zeitpunkt | Ergebnis |
|---|---|---|
| HB1 | LA-K | Kontextgebundene synthetische Definitionen mit UUID und Revision. Der Schild aus [K8](../compendium/README.md) löst Moonbeam nur im gewählten Paket auf. Fremder Kontext und fehlendes Pflichtziel scheitern. |
| HB2 | LA1 | Die eigenen Stiefel liefern die Definition für W4. Der Ausrüstungszustand gehört dem [Exemplar](../persistence/inventory-and-notes.md). |
| HB3 | Später | Eigene Einträge anlegen, Vorlagen kopieren und bearbeiten. Kopierherkunft, Regelwechsel und Revisionen gemäß HV4–HV9 berücksichtigen. |

Der [Regelkontext](../persistence/rule-context.md) wählt die Pakete. Die folgenden Entscheidungen beschreiben auch den späteren Ausbau.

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
